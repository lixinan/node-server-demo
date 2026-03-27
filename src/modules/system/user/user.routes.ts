import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { UserService } from "./user.service";

const paramsSchema = z.object({ id: z.string().min(1) });
const createSchema = z.object({
  username: z.string().min(2).max(32),
  nickname: z.string().min(1).max(32),
  password: z.string().min(6).max(64),
  status: z.number().int().min(0).max(1).optional(),
  roleIds: z.array(z.string().min(1)).optional(),
});
const updateSchema = z.object({
  nickname: z.string().min(1).max(32).optional(),
  password: z.string().min(6).max(64).optional(),
  status: z.number().int().min(0).max(1).optional(),
  roleIds: z.array(z.string().min(1)).optional(),
});

export async function systemUserRoutes(app: FastifyInstance): Promise<void> {
  const service = new UserService(app);

  // 查询用户列表：登录 + 权限校验。
  app.get(
    "/",
    { preHandler: [app.authenticate, app.authorize("system:user:list")] },
    async (_request, reply) => {
      const list = await service.list();
      return reply.send({
        code: 200,
        msg: "success",
        // 响应脱敏：永远不向前端返回密码哈希。
        data: list.map((item: { userRoles: Array<{ role: unknown }> } & Record<string, unknown>) => ({
          ...item,
          passwordHash: undefined,
          roles: item.userRoles.map((ur: { role: unknown }) => ur.role),
        })),
      });
    },
  );

  app.get(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:user:list")] },
    async (request, reply) => {
      const paramsResult = paramsSchema.safeParse(request.params);
      if (!paramsResult.success) {
        return reply.badRequest("参数错误");
      }

      const user = await service.detail(paramsResult.data.id);
      if (!user) {
        return reply.notFound("用户不存在");
      }

      return reply.send({
        code: 200,
        msg: "success",
        data: {
          ...user,
          passwordHash: undefined,
          roles: user.userRoles.map((ur: { role: unknown }) => ur.role),
        },
      });
    },
  );

  app.post(
    "/",
    { preHandler: [app.authenticate, app.authorize("system:user:add")] },
    async (request, reply) => {
      const bodyResult = createSchema.safeParse(request.body);
      if (!bodyResult.success) {
        return reply.status(400).send({ code: 400, msg: "参数校验失败", data: bodyResult.error });
      }

      const data = await service.create(bodyResult.data);
      return reply.send({
        code: 200,
        msg: "success",
        data: {
          ...data,
          passwordHash: undefined,
          roles: data.userRoles.map((ur: { role: unknown }) => ur.role),
        },
      });
    },
  );

  app.put(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:user:edit")] },
    async (request, reply) => {
      const paramsResult = paramsSchema.safeParse(request.params);
      if (!paramsResult.success) {
        return reply.badRequest("参数错误");
      }

      const bodyResult = updateSchema.safeParse(request.body);
      if (!bodyResult.success) {
        return reply.status(400).send({ code: 400, msg: "参数校验失败", data: bodyResult.error });
      }

      const data = await service.update(paramsResult.data.id, bodyResult.data);
      return reply.send({
        code: 200,
        msg: "success",
        data: {
          ...data,
          passwordHash: undefined,
          roles: data.userRoles.map((ur: { role: unknown }) => ur.role),
        },
      });
    },
  );

  app.delete(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:user:remove")] },
    async (request, reply) => {
      const paramsResult = paramsSchema.safeParse(request.params);
      if (!paramsResult.success) {
        return reply.badRequest("参数错误");
      }

      await service.remove(paramsResult.data.id);
      return reply.send({ code: 200, msg: "success", data: true });
    },
  );
}
