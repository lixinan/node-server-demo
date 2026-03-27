import type { FastifyInstance } from "fastify";

type SystemConfigRecord = {
  id: string;
  configKey: string;
  configValue: string;
  configType: string;
  remark: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export class SystemConfigService {
  constructor(private readonly app: FastifyInstance) {}

  // 统一缓存 key 规则，避免不同模块使用不一致前缀。
  private getCacheKey(configKey: string): string {
    return `sys:config:${configKey}`;
  }

  async list(): Promise<SystemConfigRecord[]> {
    return this.app.prisma.systemConfig.findMany({
      orderBy: { createdAt: "desc" },
    });
  }

  async getByKey(configKey: string): Promise<SystemConfigRecord | null> {
    const cacheKey = this.getCacheKey(configKey);
    // 先读缓存，命中则直接返回，减少数据库压力。
    const cacheValue: string | null = await this.app.cache.get(cacheKey);
    if (cacheValue) {
      return JSON.parse(cacheValue) as SystemConfigRecord;
    }

    const config = await this.app.prisma.systemConfig.findUnique({
      where: { configKey },
    });

    // 回写缓存，构建 read-through 缓存模式。
    if (config) {
      await this.app.cache.set(cacheKey, JSON.stringify(config), 300);
    }

    return config;
  }

  async setByKey(
    configKey: string,
    configValue: string,
    remark?: string,
  ): Promise<SystemConfigRecord> {
    // upsert 保证“有则更新、无则创建”，适合配置中心场景。
    const result = await this.app.prisma.systemConfig.upsert({
      where: { configKey },
      update: {
        configValue,
        remark,
      },
      create: {
        configKey,
        configValue,
        remark,
        configType: "SYSTEM",
      },
    });

    // 写后更新缓存，避免读到旧值。
    await this.app.cache.set(this.getCacheKey(configKey), JSON.stringify(result), 300);

    return result;
  }
}
