import fp from "fastify-plugin";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env";

type JwtPayload = {
  userId: string;
  username: string;
  permissions: string[];
  roleCodes: string[];
};

export const authPlugin = fp(async (app) => {
  // 注册 JWT 能力：负责 token 签发与校验。
  await app.register(import("@fastify/jwt"), {
    secret: env.JWT_SECRET,
    sign: {
      expiresIn: env.JWT_EXPIRES_IN,
    },
  });

  // authenticate: 只做“是否登录”校验，并把解析后的用户信息挂到 request.authUser。
  // 在路由上使用方式：preHandler: [app.authenticate]
  app.decorate("authenticate", async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify<JwtPayload>();
      const payload = request.user as JwtPayload;
      request.authUser = payload;
    } catch {
      reply.unauthorized("登录状态已失效，请重新登录。");
    }
  });

  // authorize: 权限点校验工厂。
  // 在路由上使用方式：preHandler: [app.authenticate, app.authorize("system:user:list")]
  app.decorate("authorize", (permission: string) => {
    return async (request: FastifyRequest, reply: FastifyReply) => {
      if (!request.authUser) {
        reply.unauthorized("未认证用户无权访问。");
        return;
      }

      const permissions = new Set(request.authUser.permissions);
      // 超级管理员权限短路。
      if (permissions.has("*:*:*") || permissions.has(permission)) {
        return;
      }

      reply.forbidden(`缺少权限: ${permission}`);
    };
  });
});
