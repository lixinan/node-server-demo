import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default("0.0.0.0"),
  JWT_SECRET: z.string().min(8),
  JWT_EXPIRES_IN: z.string().default("2h"),
  DATABASE_URL: z.string().min(1),
  CACHE_DRIVER: z.enum(["memory", "redis", "supabase"]).default("memory"),
  REDIS_URL: z.string().url().default("redis://127.0.0.1:6379"),
  SUPABASE_URL: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().url().optional(),
  ),
  SUPABASE_SERVICE_ROLE_KEY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().optional(),
  ),
  SUPABASE_CACHE_TABLE: z.string().default("app_cache"),
  SWAGGER_ENABLED: z
    .string()
    .default("true")
    .transform((value) => value.toLowerCase() === "true"),
});

export const env = envSchema.parse(process.env);
