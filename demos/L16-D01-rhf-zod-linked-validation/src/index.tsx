import { requireEl, typeValue } from "./setup-dom.js";
import { zodResolver } from "@hookform/resolvers/zod";
import { act, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { useForm } from "react-hook-form";
import { z } from "zod";

// 1. 单一真相源 Zod Schema：单字段规则 + 数字整数范围 + 跨字段密码一致联动校验
const registerSchema = z
  .object({
    nickname: z.string().trim().min(2, "昵称至少 2 个字符"),
    weeklyGoal: z
      .number({ invalid_type_error: "每周目标必须填写有效数字" })
      .int("每周目标必须为整数")
      .min(1, "每周至少 1 天")
      .max(7, "每周最多 7 天"),
    password: z.string().min(6, "密码至少 6 位"),
    confirmPassword: z.string().min(1, "请再次输入确认密码"),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["confirmPassword"], message: "两次输入的密码不一致" });
    }
  });
type RegisterFormValues = z.infer<typeof registerSchema>;

// 2. 对照组：传统受控 useState 表单（每敲一字都触发整个组件重渲染）
function ControlledMiniForm({ onRender }: { readonly onRender: () => void }): ReactElement {
  onRender();
  const [nickname, setNickname] = useState("");
  return <input id="ctrl-nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} />;
}

// 3. 推荐组：React Hook Form 非受控 register + zodResolver + 无障碍错误绑定
function RhfZodRegisterForm({
  onRender,
  onValid,
}: {
  readonly onRender: () => void;
  readonly onValid: (data: RegisterFormValues) => void;
}): ReactElement {
  onRender();
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { nickname: "", weeklyGoal: 5, password: "", confirmPassword: "" },
  });

  return (
    <form noValidate onSubmit={handleSubmit(onValid)}>
      <label htmlFor="rhf-nickname">昵称</label>
      <input id="rhf-nickname" aria-invalid={errors.nickname !== undefined} aria-describedby={errors.nickname ? "err-nickname" : undefined} {...register("nickname")} />
      {errors.nickname !== undefined && <p id="err-nickname" role="alert">{errors.nickname.message}</p>}

      <label htmlFor="rhf-goal">每周目标</label>
      <input id="rhf-goal" type="number" aria-invalid={errors.weeklyGoal !== undefined} aria-describedby={errors.weeklyGoal ? "err-goal" : undefined} {...register("weeklyGoal", { valueAsNumber: true })} />
      {errors.weeklyGoal !== undefined && <p id="err-goal" role="alert">{errors.weeklyGoal.message}</p>}

      <label htmlFor="rhf-password">密码</label>
      <input id="rhf-password" type="password" {...register("password")} />
      {errors.password !== undefined && <p id="err-password" role="alert">{errors.password.message}</p>}

      <label htmlFor="rhf-confirm">确认密码</label>
      <input id="rhf-confirm" type="password" aria-invalid={errors.confirmPassword !== undefined} aria-describedby={errors.confirmPassword ? "err-confirm" : undefined} {...register("confirmPassword")} />
      {errors.confirmPassword !== undefined && <p id="err-confirm" role="alert">{errors.confirmPassword.message}</p>}
      <button type="submit">提交注册</button>
    </form>
  );
}

async function run(): Promise<void> {
  let ctrlRenders = 0;
  let rhfRenders = 0;
  const submitted: RegisterFormValues[] = [];
  const box = document.createElement("div");
  document.body.appendChild(box);
  const root = createRoot(box);
  act(() => {
    root.render(
      <div>
        <ControlledMiniForm onRender={() => { ctrlRenders += 1; }} />
        <RhfZodRegisterForm onRender={() => { rhfRenders += 1; }} onValid={(d) => submitted.push(d)} />
      </div>,
    );
  });

  const [ctrlBefore, rhfBefore] = [ctrlRenders, rhfRenders];
  const ctrlInput = requireEl<HTMLInputElement>(box, "#ctrl-nickname");
  const rhfInput = requireEl<HTMLInputElement>(box, "#rhf-nickname");
  for (const text of ["A", "Al", "Ali", "Alic", "Alice"]) {
    act(() => { typeValue(ctrlInput, text); typeValue(rhfInput, text); });
  }
  console.log("=== 实验 1：连续击键 5 次的渲染增量对照（受控 useState vs 非受控 RHF） ===");
  console.log(`受控表单击键期间新增渲染: ${ctrlRenders - ctrlBefore} 次（累计 ${ctrlRenders} 次）`);
  console.log(`RHF 表单击键期间新增渲染: ${rhfRenders - rhfBefore} 次（累计 ${rhfRenders} 次，零多余重渲染）`);

  const goalInput = requireEl<HTMLInputElement>(box, "#rhf-goal");
  const pwdInput = requireEl<HTMLInputElement>(box, "#rhf-password");
  const confirmInput = requireEl<HTMLInputElement>(box, "#rhf-confirm");
  const form = requireEl<HTMLFormElement>(box, "form");
  const submitForm = () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

  console.log("\n=== 实验 2：单字段拦截 -> 跨字段 .superRefine 联动与无障碍绑定 ===");
  await act(async () => { typeValue(rhfInput, " "); typeValue(goalInput, ""); typeValue(pwdInput, "Secret123"); typeValue(confirmInput, "Other999"); submitForm(); });
  console.log("第 1 次拦截（单字段规则）->", Array.from(box.querySelectorAll('[role="alert"]')).map((e) => `${e.id}: ${e.textContent}`).join(" | "));
  await act(async () => { typeValue(rhfInput, "  林晓  "); typeValue(goalInput, "6"); submitForm(); });
  console.log("第 2 次拦截（跨字段联动）->", Array.from(box.querySelectorAll('[role="alert"]')).map((e) => `${e.id}: ${e.textContent}`).join(" | "));
  console.log(`confirmPassword 无障碍绑定 -> aria-invalid=${confirmInput.getAttribute("aria-invalid")}, aria-describedby=${confirmInput.getAttribute("aria-describedby")}`);

  await act(async () => { typeValue(confirmInput, "Secret123"); submitForm(); });
  console.log("\n=== 实验 3：修正输入后一次通过并输出强类型数据 ===");
  console.log("提交结果 ->", JSON.stringify(submitted[0]));
  console.log(`运行时类型核验 -> typeof weeklyGoal = "${typeof submitted[0]?.weeklyGoal}"（由 valueAsNumber + Zod 守住）`);
  act(() => { root.unmount(); });
  box.remove();
}

void run();
