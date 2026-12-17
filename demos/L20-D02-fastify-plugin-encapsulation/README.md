# 最小化独立 Demo：`L20-D02` — Fastify 插件封装隔离与 `fastify-plugin` 实验

- **关联课程**：[L20 - 轻量级现代后端框架：Fastify 路由、插件封装与请求生命周期](../../lessons/phase-03-backend-foundations/L20-fastify-routes-plugins-and-lifecycle/02-lesson.md)
- **包名**：`@ts-expert/demo-l20-d02-fastify-plugin-encapsulation`
- **单一教学目标**：通过兄弟插件的装饰器与 Hook 可见性对照，讲清 Fastify 默认的“子作用域封装隔离”以及何时必须用 `fastify-plugin`（`fp()`）打破封装。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l20-d02-fastify-plugin-encapsulation run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l20-d02-fastify-plugin-encapsulation run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：默认封装隔离（插件 A 的装饰器与 Hook 对兄弟插件 B 不可见） ===
GET /a -> body: {
  route: '/a',
  hasSecretHelper: true,
  secretHelper: 'PluginA-Only-Tool'
} | x-plugin-a: active
GET /b -> body: { route: '/b', hasSecretHelper: false, secretHelper: null } | x-plugin-a: 无

=== 实验 2：使用 fastify-plugin (fp) 打破封装（向父级与兄弟插件共享） ===
GET /c -> body: { route: '/c', hasSharedVersion: true, sharedVersion: 'v5-shared' } | x-shared-hook: yes
```

---

## 3. 代码结构说明

- `src/index.ts`（79 行）：
  - `isolatedPluginA` 与 `siblingPluginB`：两个普通插件，证明插件 A 内部挂载的装饰器 `secretHelper` 与 `onSend` Hook 被严格关在 A 的作用域内，兄弟插件 B 完全看不见；
  - `sharedGlobalPlugin`（用 `fp()` 包裹）与 `siblingPluginC`：证明加了 `fp()` 后，公共装饰器 `sharedVersion` 与全局 `x-shared-hook` 响应头成功分享给了兄弟插件 C。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手把 `fp()` 拿掉，就能立刻复现 Fastify 新手最常踩的“装饰器变成 `undefined`、钩子不生效”灵异事件。

### 实验 1：去掉公共插件外层的 `fp(...)` 包裹
1. **改动位置**：打开 `src/index.ts` 第 `37–43` 行
2. **临时修改**：把 `const sharedGlobalPlugin = fp(async (app: FastifyInstance): Promise<void> => { ... });` 外层的 `fp(...)` 去掉，改为普通函数：
   ```ts
   const sharedGlobalPlugin = async (app: FastifyInstance): Promise<void> => {
     app.decorate("sharedVersion", "v5-shared");
     app.addHook("onSend", async (_req, reply, payload) => {
       reply.header("x-shared-hook", "yes");
       return payload;
     });
   };
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l20-d02-fastify-plugin-encapsulation run start`
4. **预期观察到的行为变化**：
   ```text
   === 实验 2：使用 fastify-plugin (fp) 打破封装（向父级与兄弟插件共享） ===
   GET /c -> body: { route: '/c', hasSharedVersion: false, sharedVersion: null } | x-shared-hook: 无
   ```
5. **背后原理**：没有 `fp()` 时，Fastify 为 `sharedGlobalPlugin` 创建了一个隔离的子作用域。`sharedVersion` 和 `onSend` 钩子全被关在这个空房子里，兄弟插件 `siblingPluginC` 既拿不到装饰器，也不会触发该钩子。
6. **实验收尾**：恢复 `fp(...)` 包裹，重新运行 `typecheck` 与 `start` 确认 `hasSharedVersion: true` 与 `x-shared-hook: yes` 恢复正常。
