import Fastify from "fastify";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import sensible from "@fastify/sensible";
import { env } from "./config/env";
import { loggerConfig } from "./config/logger";
import { prismaPlugin } from "./plugins/prisma";
import { cachePlugin } from "./plugins/cache";
import { authPlugin } from "./plugins/auth";
import { authRoutes } from "./modules/auth/auth.routes";
import { systemConfigRoutes } from "./modules/system/config/config.routes";
import { systemUserRoutes } from "./modules/system/user/user.routes";
import { systemRoleRoutes } from "./modules/system/role/role.routes";
import { systemMenuRoutes } from "./modules/system/menu/menu.routes";

export function buildApp() {
  // 1) 创建 Fastify 实例：后续插件、路由、生命周期钩子都挂在这个 app 上。
  const app = Fastify({ logger: loggerConfig });

  // 2) 注册通用能力插件：错误工具、跨域、安全头。
  app.register(sensible);
  app.register(cors, { origin: true });
  app.register(helmet);

  // 3) 仅在配置开启时暴露 OpenAPI 文档，生产环境可按需关闭。
  if (env.SWAGGER_ENABLED) {
    app.register(swagger, {
      openapi: {
        info: {
          title: "Node Enterprise Template API",
          version: "1.0.0",
          description: "RuoYi-style backend template built with Fastify + Prisma",
        },
        security: [
          {
            bearerAuth: [],
          },
        ],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
            },
          },
        },
      },
    });

    app.register(swaggerUi, {
      routePrefix: "/docs",
    });
  }

  // 4) 注册基础设施插件：数据库、缓存、鉴权。
  // 说明：auth 依赖 app.jwt 与 request.authUser 装饰器，因此需要在业务路由前注册。
  app.register(prismaPlugin);
  app.register(cachePlugin);
  app.register(authPlugin);

  // 5) 健康检查用于容器探活与发布验证。
  app.get("/health", async () => {
    return {
      code: 200,
      msg: "success",
      data: {
        status: "ok",
        uptime: process.uptime(),
        timestamp: Date.now(),
      },
    };
  });

  // 6) 按领域挂载业务路由，统一 /api 前缀便于网关转发。
  app.register(authRoutes, { prefix: "/api/auth" });
  app.register(systemConfigRoutes, { prefix: "/api/system/configs" });
  app.register(systemUserRoutes, { prefix: "/api/system/users" });
  app.register(systemRoleRoutes, { prefix: "/api/system/roles" });
  app.register(systemMenuRoutes, { prefix: "/api/system/menus" });

  return app;
}
