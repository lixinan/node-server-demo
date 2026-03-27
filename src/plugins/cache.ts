import fp from "fastify-plugin";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Redis from "ioredis";
import { env } from "../config/env";

type CacheRecord = {
  cache_key: string;
  cache_value: string;
  expires_at: string | null;
};

type MemoryCacheRecord = {
  value: string;
  expiresAt: number | null;
};

type CacheAdapter = {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string, ttlSeconds?: number) => Promise<void>;
  del: (key: string) => Promise<void>;
  driver: "memory" | "redis" | "supabase";
};

function createMemoryAdapter(): CacheAdapter {
  const store = new Map<string, MemoryCacheRecord>();

  return {
    driver: "memory",
    async get(key) {
      const entry = store.get(key);
      if (!entry) {
        return null;
      }

      if (entry.expiresAt && entry.expiresAt <= Date.now()) {
        store.delete(key);
        return null;
      }

      return entry.value;
    },
    async set(key, value, ttlSeconds) {
      const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
      store.set(key, { value, expiresAt });
    },
    async del(key) {
      store.delete(key);
    },
  };
}

function createRedisAdapter(redis: Redis): CacheAdapter {
  return {
    driver: "redis",
    async get(key) {
      return redis.get(key);
    },
    async set(key, value, ttlSeconds) {
      if (ttlSeconds && ttlSeconds > 0) {
        await redis.set(key, value, "EX", ttlSeconds);
        return;
      }
      await redis.set(key, value);
    },
    async del(key) {
      await redis.del(key);
    },
  };
}

function createSupabaseAdapter(client: SupabaseClient, tableName: string): CacheAdapter {
  return {
    driver: "supabase",
    async get(key) {
      const { data, error } = await client
        .from(tableName)
        .select("cache_key, cache_value, expires_at")
        .eq("cache_key", key)
        .maybeSingle<CacheRecord>();

      if (error || !data) {
        return null;
      }

      if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) {
        await client.from(tableName).delete().eq("cache_key", key);
        return null;
      }

      return data.cache_value;
    },
    async set(key, value, ttlSeconds) {
      const expiresAt = ttlSeconds ? new Date(Date.now() + ttlSeconds * 1000).toISOString() : null;
      await client.from(tableName).upsert(
        {
          cache_key: key,
          cache_value: value,
          expires_at: expiresAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "cache_key" },
      );
    },
    async del(key) {
      await client.from(tableName).delete().eq("cache_key", key);
    },
  };
}

export const cachePlugin = fp(async (app) => {
  let adapter: CacheAdapter = createMemoryAdapter();
  let redisClient: Redis | undefined;

  if (env.CACHE_DRIVER === "redis") {
    const redis = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    });

    redis.on("error", (error) => {
      app.log.debug({ error }, "Redis client error.");
    });

    try {
      await redis.connect();
      await redis.ping();
      adapter = createRedisAdapter(redis);
      redisClient = redis;
      app.log.info("Cache driver: redis");
    } catch (error) {
      app.log.warn({ error }, "Redis unavailable, fallback to memory cache.");
    }
  }

  if (env.CACHE_DRIVER === "supabase") {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      app.log.warn("Supabase cache not configured, fallback to memory cache.");
    } else {
      try {
        const supabaseUrl: string = env.SUPABASE_URL;
        const supabaseServiceRoleKey: string = env.SUPABASE_SERVICE_ROLE_KEY;
        const supabaseTableName: string = env.SUPABASE_CACHE_TABLE;

        const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        });

        const { error } = await supabase
          .from(supabaseTableName)
          .select("cache_key")
          .limit(1);

        if (error) {
          throw error;
        }

        adapter = createSupabaseAdapter(supabase, supabaseTableName);
        app.log.info("Cache driver: supabase");
      } catch (error) {
        app.log.warn({ error }, "Supabase cache unavailable, fallback to memory cache.");
      }
    }
  }

  if (adapter.driver === "memory") {
    app.log.info("Cache driver: memory");
  }

  app.decorate("cache", adapter);

  app.addHook("onClose", async () => {
    if (redisClient && (redisClient.status === "ready" || redisClient.status === "connecting")) {
      await redisClient.quit();
    }
  });
});
