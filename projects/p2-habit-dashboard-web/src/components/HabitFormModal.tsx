import { zodResolver } from "@hookform/resolvers/zod";
import {
  useEffect,
  useId,
  type ChangeEvent,
  type ReactElement,
} from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  DEFAULT_HABIT_FORM_VALUES,
  formValuesToHabitPayload,
  habitFormSchema,
  habitItemToFormValues,
  MAX_REMINDER_TIMES,
  type HabitConfigPayload,
  type HabitFormValues,
} from "../schemas/habit-form-schema";
import {
  HABIT_CATEGORY_LABELS,
  HABIT_FREQUENCY_LABELS,
  type HabitCategory,
  type HabitFrequency,
  type HabitItem,
} from "../types/habit";
import { Modal } from "./ui/Modal";

export interface HabitFormModalProps {
  readonly isOpen: boolean;
  readonly mode: "create" | "edit";
  readonly initialHabit: HabitItem | null;
  readonly onClose: () => void;
  readonly onSubmitHabit: (payload: HabitConfigPayload) => void;
}

const CATEGORY_ORDER: readonly HabitCategory[] = [
  "health",
  "learning",
  "focus",
  "mindfulness",
];

const FREQUENCY_ORDER: readonly HabitFrequency[] = [
  "daily",
  "weekdays",
  "custom",
];

const FREQUENCY_HINTS: Readonly<Record<HabitFrequency, string>> = {
  daily: "每日坚持模式下，每周目标天数须为 7 天。",
  weekdays: "仅工作日模式下，每周目标天数范围 1–5 天。",
  custom: "自定义模式下，可自由设置每周 1–7 天目标。",
};

const SUGGESTED_TIMES: readonly string[] = ["08:30", "13:00", "21:00"];

/**
 * 复用 L15 Modal 原语构建的“新建 / 编辑习惯”复杂配置表单：
 * - 非受控 React Hook Form + zodResolver 单一真相源；
 * - useWatch 精准监听 frequency 实现局部联动提示与目标天数同步；
 * - useFieldArray 管理动态提醒时段（严守 key={field.id}）；
 * - 完整无障碍属性：noValidate / htmlFor / aria-invalid / aria-describedby / role="alert" / fieldset。
 */
export function HabitFormModal({
  isOpen,
  mode,
  initialHabit,
  onClose,
  onSubmitHabit,
}: HabitFormModalProps): ReactElement {
  const idPrefix = useId();
  const titleId = `${idPrefix}-title`;
  const descId = `${idPrefix}-description`;
  const categoryId = `${idPrefix}-category`;
  const frequencyId = `${idPrefix}-frequency`;
  const targetDaysId = `${idPrefix}-target-days`;

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<HabitFormValues>({
    resolver: zodResolver(habitFormSchema),
    defaultValues: DEFAULT_HABIT_FORM_VALUES,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "reminders",
  });

  const selectedFrequency = useWatch({ control, name: "frequency" });

  // 弹窗打开或切换编辑目标时，将 RHF 内部非受控表单状态同步为对应初始值，杜绝残留脏数据
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    reset(
      mode === "edit" && initialHabit !== null
        ? habitItemToFormValues(initialHabit)
        : DEFAULT_HABIT_FORM_VALUES,
    );
  }, [isOpen, mode, initialHabit, reset]);

  const handleFrequencyChange = (
    event: ChangeEvent<HTMLSelectElement>,
  ): void => {
    const nextFreq = event.target.value;
    if (nextFreq === "daily") {
      setValue("targetDaysPerWeek", 7, { shouldValidate: true });
    } else if (
      nextFreq === "weekdays" &&
      getValues("targetDaysPerWeek") > 5
    ) {
      setValue("targetDaysPerWeek", 5, { shouldValidate: true });
    }
  };

  const handleAddReminder = (): void => {
    if (fields.length >= MAX_REMINDER_TIMES) {
      return;
    }
    const existing = new Set(
      getValues("reminders").map((entry) => entry.time.trim()),
    );
    const nextTime =
      SUGGESTED_TIMES.find((slot) => !existing.has(slot)) ?? "18:00";
    append({ time: nextTime });
  };

  const handleValidSubmit = (values: HabitFormValues): void => {
    onSubmitHabit(formValuesToHabitPayload(values));
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      title={mode === "edit" ? "编辑习惯配置" : "新建习惯"}
      onClose={onClose}
    >
      <form
        noValidate
        data-habit-form="true"
        onSubmit={handleSubmit(handleValidSubmit)}
        className="space-y-4"
      >
        <div>
          <label
            htmlFor={titleId}
            className="block text-xs font-semibold text-slate-700"
          >
            习惯名称 <span className="text-rose-500">*</span>
          </label>
          <input
            id={titleId}
            type="text"
            placeholder="例如：每日深度阅读 30 分钟"
            aria-invalid={errors.title !== undefined}
            aria-describedby={
              errors.title !== undefined ? `${titleId}-error` : undefined
            }
            {...register("title")}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          {errors.title !== undefined && (
            <p
              id={`${titleId}-error`}
              role="alert"
              className="mt-1 text-xs font-medium text-rose-600"
            >
              {errors.title.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={descId}
            className="block text-xs font-semibold text-slate-700"
          >
            习惯说明（选填，最多 120 字）
          </label>
          <textarea
            id={descId}
            rows={2}
            placeholder="写下你的执行场景或最小启动动作"
            aria-invalid={errors.description !== undefined}
            aria-describedby={
              errors.description !== undefined ? `${descId}-error` : undefined
            }
            {...register("description")}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          {errors.description !== undefined && (
            <p
              id={`${descId}-error`}
              role="alert"
              className="mt-1 text-xs font-medium text-rose-600"
            >
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor={categoryId}
              className="block text-xs font-semibold text-slate-700"
            >
              所属分类
            </label>
            <select
              id={categoryId}
              aria-invalid={errors.category !== undefined}
              aria-describedby={
                errors.category !== undefined ? `${categoryId}-error` : undefined
              }
              {...register("category")}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {CATEGORY_ORDER.map((category) => (
                <option key={category} value={category}>
                  {HABIT_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
            {errors.category !== undefined && (
              <p
                id={`${categoryId}-error`}
                role="alert"
                className="mt-1 text-xs font-medium text-rose-600"
              >
                {errors.category.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={frequencyId}
              className="block text-xs font-semibold text-slate-700"
            >
              打卡频率
            </label>
            <select
              id={frequencyId}
              aria-invalid={errors.frequency !== undefined}
              aria-describedby={
                errors.frequency !== undefined
                  ? `${frequencyId}-error`
                  : undefined
              }
              {...register("frequency", { onChange: handleFrequencyChange })}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {FREQUENCY_ORDER.map((freq) => (
                <option key={freq} value={freq}>
                  {HABIT_FREQUENCY_LABELS[freq]}
                </option>
              ))}
            </select>
            {errors.frequency !== undefined && (
              <p
                id={`${frequencyId}-error`}
                role="alert"
                className="mt-1 text-xs font-medium text-rose-600"
              >
                {errors.frequency.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={targetDaysId}
              className="block text-xs font-semibold text-slate-700"
            >
              每周目标（天）
            </label>
            <input
              id={targetDaysId}
              type="number"
              min={1}
              max={7}
              aria-invalid={errors.targetDaysPerWeek !== undefined}
              aria-describedby={
                errors.targetDaysPerWeek !== undefined
                  ? `${targetDaysId}-error`
                  : `${targetDaysId}-hint`
              }
              {...register("targetDaysPerWeek", { valueAsNumber: true })}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <p id={`${targetDaysId}-hint`} className="text-xs text-slate-500">
          {FREQUENCY_HINTS[selectedFrequency]}
        </p>

        {errors.targetDaysPerWeek !== undefined && (
          <p
            id={`${targetDaysId}-error`}
            role="alert"
            className="text-xs font-medium text-rose-600"
          >
            {errors.targetDaysPerWeek.message}
          </p>
        )}

        <fieldset className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <legend className="text-xs font-semibold text-slate-700">
              提醒时段（可选，最多 {MAX_REMINDER_TIMES} 个）
            </legend>
            <button
              type="button"
              data-action="add-reminder"
              disabled={fields.length >= MAX_REMINDER_TIMES}
              onClick={handleAddReminder}
              className="rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              + 添加时段
            </button>
          </div>

          {fields.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              暂未设置提醒时段，需要时可点击右上角添加。
            </p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {fields.map((field, index) => {
                const inputId = `${idPrefix}-reminder-${field.id}`;
                const errorId = `${inputId}-error`;
                const rowError = errors.reminders?.[index]?.time;

                return (
                  <div key={field.id} data-reminder-row={index}>
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={inputId}
                        className="w-16 shrink-0 text-xs text-slate-600"
                      >
                        时段 {index + 1}
                      </label>
                      <input
                        id={inputId}
                        type="text"
                        placeholder="HH:MM（如 08:30）"
                        data-reminder-input={index}
                        aria-invalid={rowError !== undefined}
                        aria-describedby={
                          rowError !== undefined ? errorId : undefined
                        }
                        {...register(`reminders.${index}.time`)}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        data-action="remove-reminder"
                        data-remove-index={index}
                        onClick={() => remove(index)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        删除
                      </button>
                    </div>
                    {rowError !== undefined && (
                      <p
                        id={errorId}
                        role="alert"
                        className="mt-1 pl-18 text-xs font-medium text-rose-600"
                      >
                        {rowError.message}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {errors.reminders?.root?.message !== undefined && (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
              {errors.reminders.root.message}
            </p>
          )}
        </fieldset>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            data-action="cancel-habit-form"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            取消
          </button>
          <button
            type="submit"
            data-action="submit-habit-form"
            disabled={isSubmitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {mode === "edit" ? "保存修改" : "创建习惯"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
