# 后端模板学习手册（业务开发向）

这份手册按“先能跑，再能改，最后能扩展”的顺序设计，适合一步步上手。

## 1. 启动与验证

1. 安装依赖：`npm install`
2. 生成客户端：`npm run prisma:generate`
3. 推送结构到数据库：`npm run prisma:push`
4. 灌入基础数据：`npm run prisma:seed`
5. 启动服务：`npm run dev`
6. 验证地址：
- 健康检查：`GET /health`
- 文档：`/docs`

## 2. 先读哪几个文件

建议按下面顺序阅读：

1. `src/main.ts`
- 看服务是如何启动的。

2. `src/app.ts`
- 看插件注册顺序与路由挂载方式。

3. `src/plugins/auth.ts`
- 看登录校验和权限校验是怎么进入每个接口的。

4. `src/modules/auth/*`
- 看 token 如何签发、用户信息如何聚合。

5. `src/modules/system/*`
- 看用户、角色、菜单、配置四类典型 CRUD 写法。

## 3. 请求处理标准流程

当前模板每个接口基本遵循这个流程：

1. `preHandler` 执行登录态和权限点校验。
2. `zod.safeParse` 做参数校验。
3. `service` 层处理核心业务。
4. 统一返回 `{ code, msg, data }` 结构。

## 4. 四个系统模块要点

### 4.1 用户模块

- 文件：`src/modules/system/user/user.routes.ts`、`src/modules/system/user/user.service.ts`
- 重点：
- 密码哈希存储（`bcrypt`）
- 用户与角色是多对多关系
- 返回数据做 `passwordHash` 脱敏

### 4.2 角色模块

- 文件：`src/modules/system/role/role.routes.ts`、`src/modules/system/role/role.service.ts`
- 重点：
- 角色编码唯一
- 角色绑定权限点、菜单
- 绑定更新使用事务保证一致性

### 4.3 菜单模块

- 文件：`src/modules/system/menu/menu.routes.ts`、`src/modules/system/menu/menu.service.ts`
- 重点：
- 平铺表转树结构
- 父子关系合法性校验
- 删除时先删子节点

### 4.4 配置模块

- 文件：`src/modules/system/config/config.routes.ts`、`src/modules/system/config/config.service.ts`
- 重点：
- `upsert` 适合配置中心
- Redis 可选缓存（无 Redis 自动降级）

## 5. 如何新增一个业务模块（推荐模板）

假设你要新增“订单模块”，建议复制以下模式：

1. 新增目录：`src/modules/order`
2. 写 `order.service.ts`：只放业务逻辑和数据库操作
3. 写 `order.routes.ts`：只放路由、校验、调用 service
4. 在 `src/app.ts` 注册路由：`/api/order`
5. 增加权限点：
- `order:list`
- `order:add`
- `order:edit`
- `order:remove`
6. 在 `prisma/seed.ts` 给管理员角色绑定上述权限

## 6. 业务开发约定（建议）

1. 路由层不写复杂业务逻辑，复杂逻辑都放 service。
2. service 里涉及多表更新时，优先用事务。
3. 接口权限点命名统一：`模块:资源:动作`。
4. 涉及敏感字段（密码、密钥）必须脱敏后返回。
5. 所有新增接口都补充到 `/docs` 的说明里。

## 7. 常见问题

1. 启动报 Redis 连接失败
- Redis 是可选组件，不影响主流程，可先忽略。

5. 本地没有 Redis，想用 Supabase 做缓存怎么办
- 在 `.env` 中设置 `CACHE_DRIVER=supabase`。
- 配置 `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`。
- 确保 Supabase 里存在 `app_cache` 表（已可通过 MCP SQL 创建）。
- 启动日志出现 `Cache driver: supabase` 即表示替代方案生效。

2. 鉴权总是 401
- 检查是否携带 `Authorization: Bearer <token>`。

3. 鉴权 403
- 说明登录了但权限点不匹配，检查角色绑定权限。

4. 数据库结构更新不生效
- 执行 `npm run prisma:push`（或按需走 migrate 流程）。

## 8. 下一步学习建议

1. 给所有列表接口补分页参数（pageNum/pageSize）。
2. 给关键操作补操作日志（审计追踪）。
3. 接入刷新令牌（Refresh Token）与会话管理。
4. 用统一异常处理格式封装业务错误码。
