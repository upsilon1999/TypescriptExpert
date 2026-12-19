import { z } from "zod";
import type { LoginInput, RegisterInput } from "../types/auth.js";

const emailSchema = z
  .string({ required_error: "邮箱不能为空" })
  .trim()
  .toLowerCase()
  .email("请输入合法的电子邮箱地址")
  .max(120, "邮箱长度不能超过 120 个字符");

const registerPasswordSchema = z
  .string({ required_error: "密码不能为空" })
  .min(8, "密码长度至少需要 8 位")
  .max(72, "密码长度不能超过 72 位")
  .refine(
    (pwd) => /[A-Za-z]/.test(pwd) && /\d/.test(pwd),
    "密码必须同时包含英文字母和数字",
  );

export const registerBodySchema = z
  .object({
    email: emailSchema,
    name: z
      .string({ required_error: "昵称不能为空" })
      .trim()
      .min(1, "昵称不能为空")
      .max(60, "昵称长度不能超过 60 个字符"),
    password: registerPasswordSchema,
  })
  .strict();

export const loginBodySchema = z
  .object({
    email: emailSchema,
    password: z
      .string({ required_error: "密码不能为空" })
      .min(1, "密码不能为空")
      .max(72, "密码长度不能超过 72 位"),
  })
  .strict();

export const refreshBodySchema = z
  .object({
    refreshToken: z
      .string({ required_error: "refreshToken 不能为空" })
      .trim()
      .min(20, "refreshToken 格式无效"),
  })
  .strict();

/** 出参白名单 DTO：强制只输出安全字段，从契约层彻底阻断 passwordHash 泄露 */
export const authUserResponseSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  createdAt: z.string(),
});

export const tokenPairResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().int().positive(),
});

export const authSessionResponseSchema = z.object({
  user: authUserResponseSchema,
  tokens: tokenPairResponseSchema,
});

export function parseRegisterBody(rawBody: unknown): RegisterInput {
  return registerBodySchema.parse(rawBody);
}

export function parseLoginBody(rawBody: unknown): LoginInput {
  return loginBodySchema.parse(rawBody);
}

export function parseRefreshBody(rawBody: unknown): { readonly refreshToken: string } {
  return refreshBodySchema.parse(rawBody);
}
