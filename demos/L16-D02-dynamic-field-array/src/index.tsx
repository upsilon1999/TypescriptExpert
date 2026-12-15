import { requireEl, typeValue } from "./setup-dom.js";
import { zodResolver } from "@hookform/resolvers/zod";
import { act, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

// 1. 动态提醒时段数组 Schema：单行 HH:MM 格式 + 1~3 条限制 + 跨行查重
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const reminderListSchema = z.object({
  reminders: z
    .array(z.object({ time: z.string().regex(TIME_RE, "请按 HH:MM 格式填写（如 08:30）") }))
    .min(1, "至少保留 1 个提醒时段")
    .max(3, "最多设置 3 个提醒时段")
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      for (const [idx, item] of items.entries()) {
        if (seen.has(item.time)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [idx, "time"], message: `时段 ${item.time} 重复` });
        }
        seen.add(item.time);
      }
    }),
});
type ReminderFormValues = z.infer<typeof reminderListSchema>;

// 2. 带局部备注状态的单行子组件：父级若错用 key={index}，删首行会把旧标签错贴到下一行！
interface ReminderRowProps {
  readonly index: number;
  readonly initialLabel: string;
  readonly registerProps: ReturnType<ReturnType<typeof useForm<ReminderFormValues>>["register"]>;
  readonly errorText: string | undefined;
  readonly onRemove: () => void;
}
function ReminderRow({ index, initialLabel, registerProps, errorText, onRemove }: ReminderRowProps): ReactElement {
  const [rowTag] = useState(initialLabel);
  return (
    <div data-row={index}>
      <span data-tag="true">{rowTag}</span>
      <input data-time-input={index} {...registerProps} />
      <button type="button" data-remove={index} onClick={onRemove}>删除</button>
      {errorText !== undefined && <span role="alert">{errorText}</span>}
    </div>
  );
}

function ReminderArrayForm({
  keyStrategy,
  onValid,
}: {
  readonly keyStrategy: "index" | "fieldId";
  readonly onValid: (data: ReminderFormValues) => void;
}): ReactElement {
  const { control, register, handleSubmit, formState: { errors } } = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderListSchema),
    defaultValues: { reminders: [{ time: "07:30" }, { time: "12:00" }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "reminders" });

  return (
    <form noValidate onSubmit={handleSubmit(onValid)}>
      {fields.map((field, index) => (
        <ReminderRow
          key={keyStrategy === "fieldId" ? field.id : index}
          index={index}
          initialLabel={`入队标签#${field.time}`}
          registerProps={register(`reminders.${index}.time`)}
          errorText={errors.reminders?.[index]?.time?.message}
          onRemove={() => remove(index)}
        />
      ))}
      <button type="button" data-add="true" onClick={() => append({ time: "21:00" })}>新增时段</button>
      <button type="submit">保存提醒</button>
    </form>
  );
}

async function runStrategy(title: string, keyStrategy: "index" | "fieldId"): Promise<void> {
  console.log(`\n=== ${title} ===`);
  const submitted: ReminderFormValues[] = [];
  const box = document.createElement("div");
  document.body.appendChild(box);
  const root = createRoot(box);
  act(() => { root.render(<ReminderArrayForm keyStrategy={keyStrategy} onValid={(d) => submitted.push(d)} />); });
  act(() => { requireEl<HTMLButtonElement>(box, '[data-add="true"]').click(); });
  act(() => { requireEl<HTMLButtonElement>(box, '[data-remove="0"]').click(); });

  const rows = Array.from(box.querySelectorAll("[data-row]")).map((row) => {
    const tag = row.querySelector('[data-tag="true"]')?.textContent ?? "";
    const val = row.querySelector<HTMLInputElement>("input")?.value ?? "";
    return `[${tag} -> 输入框值="${val}"]`;
  });
  console.log("删第 0 行(07:30)后剩余 2 行 ->", rows.join(" | "));

  if (keyStrategy === "fieldId") {
    const firstInput = requireEl<HTMLInputElement>(box, '[data-time-input="0"]');
    const secondInput = requireEl<HTMLInputElement>(box, '[data-time-input="1"]');
    const form = requireEl<HTMLFormElement>(box, "form");
    const submitForm = () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await act(async () => { typeValue(firstInput, "08:00"); typeValue(secondInput, "08:00"); submitForm(); });
    console.log("填入重复 08:00 提交拦截 ->", Array.from(box.querySelectorAll('[role="alert"]')).map((e) => e.textContent).join(" | "));
    await act(async () => { typeValue(secondInput, "20:30"); submitForm(); });
    console.log("修正为 20:30 后合法提交 ->", JSON.stringify(submitted[0]));
  }
  act(() => { root.unmount(); });
  box.remove();
}

async function run(): Promise<void> {
  await runStrategy("实验 1：反例 key={index} — 删除第 0 行后，旧标签错贴在新行上！", "index");
  await runStrategy("实验 2：正解 key={field.id} — 删除第 0 行后严丝合缝 + 跨行查重校验", "fieldId");
}

void run();
