import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { MenuService } from "./menu.service";

const paramsSchema = z.object({ id: z.string().min(1) });
const createSchema = z.object({
  parentId: z.string().min(1).optional(),
  name: z.string().min(1).max(64),
  path: z.string().max(128).optional(),
  component: z.string().max(128).optional(),
  menuType: z.enum(["M", "C", "F"]).optional(),
  perms: z.string().max(128).optional(),
  icon: z.string().max(64).optional(),
  orderNum: z.number().int().min(0).optional(),
  status: z.number().int().min(0).max(1).optional(),
});
const updateSchema = createSchema.partial();

export async function systemMenuRoutes(app: FastifyInstance): Promise<void> {
  const service = new MenuService(app);

  // 菜单列表返回树结构，直接给前端菜单组件使用。
  app.get(
    "/",
    { preHandler: [app.authenticate, app.authorize("system:menu:list")] },
    async (_request, reply) => {
      const list = await service.list();
      return reply.send({
        code: 200,
        msg: "success",
        data: service.buildTree(list as Parameters<typeof service.buildTree>[0]),
      });
    },
  );

  app.get(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:menu:list")] },
    async (request, reply) => {
      const paramsResult = paramsSchema.safeParse(request.params);
      if (!paramsResult.success) {
        return reply.badRequest("参数错误");
      }

      const data = await service.detail(paramsResult.data.id);
      if (!data) {
        return reply.notFound("菜单不存在");
      }

      return reply.send({ code: 200, msg: "success", data });
    },
  );

  app.post(
    "/",
    { preHandler: [app.authenticate, app.authorize("system:menu:add")] },
    async (request, reply) => {
      const bodyResult = createSchema.safeParse(request.body);
      if (!bodyResult.success) {
        return reply.status(400).send({ code: 400, msg: "参数校验失败", data: bodyResult.error });
      }

      const data = await service.create(bodyResult.data);
      return reply.send({ code: 200, msg: "success", data });
    },
  );

  app.put(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:menu:edit")] },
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
      return reply.send({ code: 200, msg: "success", data });
    },
  );

  app.delete(
    "/:id",
    { preHandler: [app.authenticate, app.authorize("system:menu:remove")] },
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
