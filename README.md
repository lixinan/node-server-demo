# Node Enterprise Backend Template

一个参考若依设计理念的 Node.js 后端模板：

- 模块化结构（auth/system）
- JWT 登录认证 + RBAC 权限点校验
- 系统参数配置中心（数据库持久化 + Redis 缓存）
- 用户/角色/菜单管理完整 CRUD
- Fastify + Prisma + Zod + Swagger
- TypeScript + ESLint + Vitest

## 技术栈

- Node.js 18+（推荐升级到 Node.js 22 LTS）
- Fastify 4
- Prisma 5（默认使用 Supabase PostgreSQL）
- Redis（可选，未连接时自动降级）
- 可切换缓存驱动：memory / redis / supabase

## 快速开始

```bash
npm install
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
npm run dev
```

启动后访问：

- 文档: http://localhost:3000/docs
- 健康检查: http://localhost:3000/health

默认管理员账号：

- 用户名: admin
- 密码: admin123

测试账号：

- 用户名: manager_demo
- 密码: admin123
- 用户名: auditor_demo
- 密码: admin123

## 学习文档

- 逐步学习手册：`docs/LEARNING_GUIDE.md`

## 无 Redis 替代方案（Supabase）

1. 在 `.env` 配置：

```bash
CACHE_DRIVER=supabase
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
SUPABASE_CACHE_TABLE=app_cache
```

2. 在 Supabase 中创建缓存表（建议使用 MCP SQL 执行）：

```sql
create table if not exists public.app_cache (
  cache_key text primary key,
  cache_value text not null,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_app_cache_expires_at on public.app_cache (expires_at);
```

3. 启动后日志看到 `Cache driver: supabase` 即表示已生效；如果 Supabase 不可用会自动回退到内存缓存。

## Swagger 调试常见报错

如果你在 `/docs` 里直接点 Try it out，常见报错并不一定是数据库问题：

- `POST /api/auth/login` 返回 400：通常是没有传 `username` 和 `password`。
- 其他系统接口返回 401/403：通常是没有先登录并在 Swagger 里带 `Bearer <token>`。

推荐调试顺序：

1. 先调用 `POST /api/auth/login`，body 传：

```json
{
  "username": "admin",
  "password": "admin123"
}
```

2. 拿到 `accessToken` 后，在 Swagger 的 Authorize 输入：

```text
Bearer <accessToken>
```

3. 再调用户/角色/菜单/配置接口。

## 业务表放入 Supabase（已完成）

已通过 Supabase MCP 在 `public` schema 创建以下业务表：

- `User`
- `Role`
- `Permission`
- `Menu`
- `UserRole`
- `RolePermission`
- `RoleMenu`
- `SystemConfig`

另外缓存表 `app_cache` 也已创建。

当前项目已切换为 Supabase PostgreSQL 数据源。

请确保 `.env` 中的 `DATABASE_URL` 是你的 Supabase 连接串，例如：

```bash
DATABASE_URL="<paste-your-supabase-postgres-connection-string>"
```

请务必从 Supabase 控制台复制原始连接串：

- 路径：`Project Settings` -> `Database` -> `Connection string`
- 不要手动拼接域名，否则容易出现 `P1001`（数据库地址不可达）
- 如直连不可达，优先使用 Supabase 提供的 Pooler 连接串

并确保 `SUPABASE_SERVICE_ROLE_KEY` 使用 service role key（不要使用 publishable key）。

## 目录结构

```text
src/
  config/                # 环境变量与日志
  plugins/               # prisma/redis/auth 插件
  modules/
    auth/                # 登录与用户信息
    system/user/         # 用户管理 CRUD
    system/role/         # 角色管理 CRUD
    system/menu/         # 菜单管理 CRUD
    system/config/       # 系统参数配置中心
  app.ts                 # 应用装配
  main.ts                # 启动入口
prisma/
  schema.prisma
  seed.ts
```

## 鉴权模型

- 登录后签发 JWT
- 通过 `app.authenticate` 校验登录态
- 通过 `app.authorize("module:resource:action")` 校验权限点
- 支持超级权限 `*:*:*`

## 核心接口

- `POST /api/auth/login` 登录
- `GET /api/auth/profile` 当前用户信息

- 用户管理（需对应权限）
- `GET /api/system/users`
- `GET /api/system/users/:id`
- `POST /api/system/users`
- `PUT /api/system/users/:id`
- `DELETE /api/system/users/:id`

- 角色管理（需对应权限）
- `GET /api/system/roles`
- `GET /api/system/roles/:id`
- `POST /api/system/roles`
- `PUT /api/system/roles/:id`
- `DELETE /api/system/roles/:id`

- 菜单管理（需对应权限）
- `GET /api/system/menus`
- `GET /api/system/menus/:id`
- `POST /api/system/menus`
- `PUT /api/system/menus/:id`
- `DELETE /api/system/menus/:id`

- `GET /api/system/configs` 查询系统参数（需 `system:config:list`）
- `GET /api/system/configs/:configKey` 查询单个参数
- `PUT /api/system/configs/:configKey` 修改参数（需 `system:config:edit`）

## 后续建议扩展

- 操作日志、登录日志、字典管理
- 多租户与数据权限增强
- 刷新令牌、设备会话管理
- OpenTelemetry、任务调度、消息总线
