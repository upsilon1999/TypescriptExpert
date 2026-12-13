# 最小化独立 Demo：`L12-D02` — 掀开 JSX 魔法盖子与强类型 `Props` 契约

- **关联课程**：[L12 - 浏览器与 React 的第一性原理：`UI = f(state)`](../../lessons/phase-02-modern-frontend/L12-browser-and-react-first-principles/02-lesson.md)
- **包名**：`@ts-expert/demo-l12-d02-jsx-element-and-typed-props`
- **单一教学目标**：通过把 JSX 标签与手工调用 `jsx()` 产出的原始 `ReactElement` 普通 JS 对象并排解剖，彻底破除 JSX 神秘感；同时演练函数组件 **Props 强类型契约**、`children: ReactNode` 插槽、条件渲染与列表唯一 `key`。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l12-d02-jsx-element-and-typed-props run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l12-d02-jsx-element-and-typed-props run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：掀开 JSX 盖子 —— JSX 语法糖 vs 手写 jsx() 产出的 ReactElement ===
  [JSX 写法产出对象] {
  '$$typeof': 'Symbol(react.transitional.element)',
  type: 'StatusBadge',
  key: null,
  props: { label: '今日已打卡', tone: 'ok' }
}
  [手写 jsx() 产出对象] {
  '$$typeof': 'Symbol(react.transitional.element)',
  type: 'StatusBadge',
  key: null,
  props: { label: '今日已打卡', tone: 'ok' }
}
  两者 type 指向同一个函数：true
  两者 props 内容完全一致：true
  [原生标签 <span> 产出的 ReactElement] { type: 'span', props: { className: 'pill', children: '连续 7 天' } }

=== 实验 2：Props 强类型契约 + children 插槽 + 唯一 key 列表渲染 ===
<section><h2>本周追踪列表</h2><div><article data-habit-id="hb-run"><h3>晨跑 30 分钟</h3><span data-tone="ok">[今日已完成]</span><p>每周目标：5 天 | 连续打卡 12 天</p></article><article data-habit-id="hb-ts"><h3>TypeScript 实战练习</h3><span data-tone="pending">[进行中]</span><p>每周目标：6 天 | 连续打卡 6 天</p></article><article data-habit-id="hb-read"><h3>睡前技术阅读</h3><span data-tone="paused">[已暂停]</span><p>每周目标：4 天 | 今日重新出发</p></article></div></section>
```

---

## 3. 代码结构说明

- `src/index.tsx`（106 行）：实验 1 对比 `<StatusBadge ... />` 与 `jsx(StatusBadge, ...)` 产出的纯 JS `ReactElement` 图纸对象（以及原生标签 `<span>` 的 `type` 与 `className`）；实验 2 演练 `HabitSection`（`children: ReactNode`）、`HabitCard`（强类型 `Props` + 可选默认值 + 三元条件渲染）与带唯一 `key={item.id}` 的 `.map()` 列表渲染。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查并开启 `"jsx": "react-jsx"` 与浏览器 `DOM` 类型库。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 如何守护组件传参与 JSX 插槽边界。

### 实验 1：传入组件契约未允许的字面量属性值
1. **改动位置**：打开 `src/index.tsx` 第 `17` 行
2. **临时修改**：将 `tone="ok"` 改为 `tone="urgent"`（一个未在 `BadgeTone` 联合白名单里的词）
3. **执行命令**：`pnpm --filter @ts-expert/demo-l12-d02-jsx-element-and-typed-props run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(17,51): error TS2322: Type '"urgent"' is not assignable to type 'BadgeTone'.
   ```
5. **背后原理**：组件 `StatusBadgeProps` 用字面量联合 `type BadgeTone = "ok" | "pending" | "paused"` 锁死了所有合法视觉状态；拼错或瞎传枚举值在打开浏览器之前就会被 TS 立刻拦下（如果你顺手把 `tone="ok"` 整项删掉，还会看到 `TS2741` 提示缺少必填属性）。
6. **还原代码**：改回 `tone="ok"`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：把普通 JS 对象直接塞进 JSX `{}` 插槽
1. **改动位置**：打开 `src/index.tsx` 第 `80` 行
2. **临时修改**：将 `<h3>{habit.title}</h3>` 改为 `<h3>{habit}</h3>`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l12-d02-jsx-element-and-typed-props run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(80,11): error TS2322: Type 'HabitItem' is not assignable to type 'ReactNode'.
   ```
5. **背后原理**：JSX 大括号 `{}` 里只能放入满足 `ReactNode` 类型的值（字符串、数字、React 元素、合法数组、布尔/空值）。普通对象不知道该怎么直接画成文字，若在纯 JS 里硬塞会在浏览器里直接白屏崩溃，而 TS 在编译期用 `ReactNode` 契约替你提前挡枪。
6. **还原代码**：改回 `<h3>{habit.title}</h3>`，再次运行 `typecheck` 确认恢复无报错。
