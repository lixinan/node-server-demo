import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { SystemConfigService } from "./config.service";

const updateConfigSchema = z.object({
  configValue: z.string().min(1),
  remark: z.string().optional(),
});

export async function systemConfigRoutes(app: FastifyInstance): Promise<void> {
  const service = new SystemConfigService(app);

  app.get(
    "/",
    {
      preHandler: [app.authenticate, app.authorize("system:config:list")],
    },
    async (_request, reply) => {
      const data = await service.list();
      return reply.send({ code: 200, msg: "success", data });
    },
  );

  app.get(
    "/:configKey",
    {
      preHandler: [app.authenticate, app.authorize("system:config:list")],
    },
    async (request, reply) => {
      const paramsSchema = z.object({ configKey: z.string().min(1) });
      const paramsResult = paramsSchema.safeParse(request.params);
      if (!paramsResult.success) {
        return reply.badRequest("参数错误");
      }

      const data = await service.getByKey(paramsResult.data.configKey);
      if (!data) {
        return reply.notFound("配置项不存在");
      }

      return reply.send({ code: 200, msg: "success", data });
    },
  );

  app.put(
    "/:configKey",
    {
      preHandler: [app.authenticate, app.authorize("system:config:edit")],
    },
    async (request, reply) => {
      const paramsSchema = z.object({ configKey: z.string().min(1) });
      const paramsResult = paramsSchema.safeParse(request.params);
      if (!paramsResult.success) {
        return reply.badRequest("参数错误");
      }

      const bodyResult = updateConfigSchema.safeParse(request.body);
      if (!bodyResult.success) {
        return reply.status(400).send({
          code: 400,
          msg: "参数校验失败",
          data: {
            issues: bodyResult.error.issues,
          },
        });
      }

      const data = await service.setByKey(
        paramsResult.data.configKey,
        bodyResult.data.configValue,
        bodyResult.data.remark,
      );

      return reply.send({ code: 200, msg: "success", data });
    },
  );
}
