import { buildApp } from "./app";
import { env } from "./config/env";

async function bootstrap(): Promise<void> {
  // 应用装配（插件 + 路由）在 buildApp 内完成。
  const app = buildApp();

  try {
    // 启动 HTTP 服务。HOST/PORT 从 .env 读取，方便不同环境切换。
    await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    app.log.info(`Server running at http://${env.HOST}:${env.PORT}`);
  } catch (error) {
    app.log.error(error, "Server startup failed");
    process.exit(1);
  }
}

// 显式忽略顶层 Promise，避免未捕获告警。
void bootstrap();
