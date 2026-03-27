import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AuthService } from "./auth.service";

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const authService = new AuthService(app);

  // 登录接口：校验参数 -> 校验账号密码 -> 返回 accessToken。
  app.post("/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        code: 400,
        msg: "参数校验失败",
        data: {
          issues: parsed.error.issues,
        },
      });
    }

    const data = await authService.login(parsed.data);
    return reply.send({ code: 200, msg: "success", data });
  });

  // 获取当前登录用户：必须先通过 authenticate。
  app.get("/profile", { preHandler: [app.authenticate] }, async (request, reply) => {
    const authUser = request.authUser;
    if (!authUser) {
      return reply.unauthorized("未登录");
    }

    const data = await authService.profile(authUser.userId);
    return reply.send({ code: 200, msg: "success", data });
  });
}
