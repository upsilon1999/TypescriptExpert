import { z } from "zod";
import { WorkspaceSlugSchema, type TaskAction } from "./task-contract.js";

/**
 * 多租户工作区（Workspace）成员角色枚举
 */
export const WorkspaceRoleSchema = z.enum(["owner", "admin", "member", "viewer"]);

/**
 * 租户内细粒度权限点（前后端共享单一真相源）
 */
export const WorkspacePermissionSchema = z.enum([
  "task:read",
  "task:create",
  "task:transition",
  "task:archive",
  "member:invite",
  "member:manage_role",
]);

export const WorkspaceSummarySchema = z
  .object({
    slug: WorkspaceSlugSchema,
    name: z.string().trim().min(2).max(60),
    role: WorkspaceRoleSchema,
  })
  .strict();

export const WorkspaceMemberSchema = z
  .object({
    workspaceSlug: WorkspaceSlugSchema,
    userId: z.string().trim().min(1).max(60),
    email: z.string().trim().email().max(120),
    displayName: z.string().trim().min(1).max(60),
    role: WorkspaceRoleSchema,
    joinedAt: z.string().datetime(),
  })
  .strict();

export const WorkspaceInviteStatusSchema = z.enum(["pending", "accepted", "revoked"]);

export const WorkspaceInviteSchema = z
  .object({
    token: z.string().min(8).max(80),
    workspaceSlug: WorkspaceSlugSchema,
    email: z.string().trim().email().max(120),
    role: WorkspaceRoleSchema,
    status: WorkspaceInviteStatusSchema,
    invitedByUserId: z.string().min(1).max(60),
    createdAt: z.string().datetime(),
  })
  .strict();

export const InviteMemberInputSchema = z
  .object({
    email: z.string().trim().email().max(120),
    role: z.enum(["admin", "member", "viewer"]),
  })
  .strict();

export const UpdateMemberRoleInputSchema = z
  .object({
    targetUserId: z.string().trim().min(1).max(60),
    nextRole: WorkspaceRoleSchema,
  })
  .strict();

export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;
export type WorkspacePermission = z.infer<typeof WorkspacePermissionSchema>;
export type WorkspaceSummary = z.infer<typeof WorkspaceSummarySchema>;
export type WorkspaceMember = z.infer<typeof WorkspaceMemberSchema>;
export type WorkspaceInviteStatus = z.infer<typeof WorkspaceInviteStatusSchema>;
export type WorkspaceInvite = z.infer<typeof WorkspaceInviteSchema>;
export type InviteMemberInput = z.infer<typeof InviteMemberInputSchema>;
export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleInputSchema>;

/**
 * 租户内角色-权限矩阵（纯数据真相源，零框架与 Node 依赖）
 */
export const WORKSPACE_ROLE_PERMISSIONS: Readonly<Record<WorkspaceRole, readonly WorkspacePermission[]>> = {
  owner: [
    "task:read",
    "task:create",
    "task:transition",
    "task:archive",
    "member:invite",
    "member:manage_role",
  ],
  admin: ["task:read", "task:create", "task:transition", "task:archive", "member:invite"],
  member: ["task:read", "task:create", "task:transition"],
  viewer: ["task:read"],
};

export function hasWorkspacePermission(
  role: WorkspaceRole,
  permission: WorkspacePermission,
): boolean {
  return WORKSPACE_ROLE_PERMISSIONS[role].includes(permission);
}

/** 根据工单动作判断当前工作区角色是否具备执行权限（前后端共用） */
export function canRoleExecuteTaskAction(role: WorkspaceRole, action: TaskAction): boolean {
  if (action === "ARCHIVE") {
    return hasWorkspacePermission(role, "task:archive");
  }
  return hasWorkspacePermission(role, "task:transition");
}
