import fp from "fastify-plugin";
import Redis from "ioredis";
import { env } from "../config/env";

export const redisPlugin = fp(async (app) => {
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
    app.decorate("redis", redis);
  } catch (error) {
    app.log.warn({ error }, "Redis unavailable, fallback to in-process cache.");
  }

  app.addHook("onClose", async () => {
    if (redis.status === "ready" || redis.status === "connecting") {
      await redis.quit();
    }
  });
});
