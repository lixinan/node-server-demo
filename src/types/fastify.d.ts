import type { PrismaClient } from "@prisma/client";

type CacheAdapter = {
  driver: "memory" | "redis" | "supabase";
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string, ttlSeconds?: number) => Promise<void>;
  del: (key: string) => Promise<void>;
};

declare module "fastify" {
  interface FastifyRequest {
    authUser?: {
      userId: string;
      username: string;
      permissions: string[];
      roleCodes: string[];
    };
  }

  interface FastifyInstance {
    prisma: PrismaClient;
    cache: CacheAdapter;
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authorize: (
      permission: string,
    ) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
