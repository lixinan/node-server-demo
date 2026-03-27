import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { RoleService } from "./role.service";

const paramsSchema = z.object({ id: z.string().min(1) });
const createSchema = z.object({
  code: z.string().min(2).max(64),
  name: z.string().min(1).max(64),
  dataScope: z.string().min(1).max(32).optional(),
  permissionIds: z.array(z.string().min(1)).optional(),
  menuIds: z.array(z.string().min(1)).optional(),
});
const updateSchema = z.object({
  name: z.string().min(1).max(64).optional(),
  dataScope: z.string().min(1).max(32).optional(),
  permissionIds: z.array(z.string().min(1)).optional(),
  menuIds: z.array(z.string().min(1)).optional(),
});

export async function systemRoleRoutes(app: FastifyInstance): Promise<void> {
  const service = new RoleService(app);

  // 角色列表：返回角色基础信息 + 关联权限 + 关联菜单。
  app.get(
    "/",
    { preHandler: [app.authenticate, app.authorize("system:role:list")] },
    async (_request, reply) => {
      const data = await service.list();
      return reply.send({
        code: 200,
        msg: "success",
        data: data.map(
          (
            role: {
              rolePermissions: Array<{ permission: unknown }>;
              roleMenus: Array<{ menu: unknown }>;
            } & Record<string, unknown>,
          ) => ({
          ...role,
          permissions: role.rolePermissions.map((rp: { permission: unknown }) => rp.permission),
          menus: role.roleMenus.map((rm: { menu: unknown }) => rm.menu),
          }),
        ),
      });
    },
  );

  app.get(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:role:list")] },
    async (request, reply) => {
      const paramsResult = paramsSchema.safeParse(request.params);
      if (!paramsResult.success) {
        return reply.badRequest("参数错误");
      }

      const data = await service.detail(paramsResult.data.id);
      if (!data) {
        return reply.notFound("角色不存在");
      }

      return reply.send({
        code: 200,
        msg: "success",
        data: {
          ...data,
          permissions: data.rolePermissions.map((rp: { permission: unknown }) => rp.permission),
          menus: data.roleMenus.map((rm: { menu: unknown }) => rm.menu),
        },
      });
    },
  );

  app.post(
    "/",
    { preHandler: [app.authenticate, app.authorize("system:role:add")] },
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
          permissions: data.rolePermissions.map((rp: { permission: unknown }) => rp.permission),
          menus: data.roleMenus.map((rm: { menu: unknown }) => rm.menu),
        },
      });
    },
  );

  app.put(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:role:edit")] },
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
          permissions: data.rolePermissions.map((rp: { permission: unknown }) => rp.permission),
          menus: data.roleMenus.map((rm: { menu: unknown }) => rm.menu),
        },
      });
    },
  );

  app.delete(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:role:remove")] },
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
