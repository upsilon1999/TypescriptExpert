import { BadRequestException, type PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
  readonly code: string;
}

export class ZodValidationPipe<TOutput> implements PipeTransform<unknown, TOutput> {
  constructor(private readonly schema: ZodType<TOutput>) {}

  transform(value: unknown): TOutput {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      const errors: ValidationIssue[] = parsed.error.issues.map((issue) => ({
        path: issue.path.length > 0 ? issue.path.join(".") : "$",
        message: issue.message,
        code: issue.code,
      }));
      throw new BadRequestException({
        detail: "请求参数校验失败",
        errors,
      });
    }
    return parsed.data;
  }
}
