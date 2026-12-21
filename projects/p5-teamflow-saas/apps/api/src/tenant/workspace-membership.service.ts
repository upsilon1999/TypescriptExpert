import {
  hasWorkspacePermission,
  InviteMemberInputSchema,
  ProblemDetailsSchema,
  TEAMFLOW_ERROR_CODES,
  UpdateMemberRoleInputSchema,
  WorkspaceInviteSchema,
  WorkspaceMemberSchema,
  WorkspaceSlugSchema,
  WorkspaceSummarySchema,
  type ProblemDetails,
  type WorkspaceInvite,
  type WorkspaceMember,
  type WorkspaceRole,
  type WorkspaceSummary,
} from "@ts-expert/p5-shared-contracts";
import { requireTenantContext, type TenantRequestContext } from "./tenant-context.js";

export type WorkspaceServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly problem: ProblemDetails };

interface WorkspaceRecord {
  readonly slug: string;
  readonly name: string;
}

interface MutableMemberRecord {
  readonly workspaceSlug: string;
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  role: WorkspaceRole;
  readonly joinedAt: string;
}

interface MutableInviteRecord {
  readonly token: string;
  readonly workspaceSlug: string;
  readonly email: string;
  readonly role: WorkspaceRole;
  status: "pending" | "accepted" | "revoked";
  readonly invitedByUserId: string;
  readonly createdAt: string;
}

/**
 * 多租户工作区（Workspace）成员资格、安全切换与邀请管理服务
 */
export class WorkspaceMembershipService {
  private readonly workspaces = new Map<string, WorkspaceRecord>();
  private readonly members: MutableMemberRecord[] = [];
  private readonly invites = new Map<string, MutableInviteRecord>();
  private inviteSequence = 1;

  public registerWorkspace(
    slug: string,
    name: string,
    founder: { readonly userId: string; readonly email: string; readonly displayName: string },
    nowIso = new Date().toISOString(),
  ): WorkspaceSummary {
    const validSlug = WorkspaceSlugSchema.parse(slug);
    this.workspaces.set(validSlug, { slug: validSlug, name: name.trim() });
    this.members.push({
      workspaceSlug: validSlug,
      userId: founder.userId,
      email: founder.email.trim().toLowerCase(),
      displayName: founder.displayName.trim(),
      role: "owner",
      joinedAt: nowIso,
    });
    return WorkspaceSummarySchema.parse({ slug: validSlug, name: name.trim(), role: "owner" });
  }

  public listUserWorkspaces(userId: string): readonly WorkspaceSummary[] {
    return this.members
      .filter((member) => member.userId === userId)
      .flatMap((member) => {
        const ws = this.workspaces.get(member.workspaceSlug);
        if (ws === undefined) {
          return [];
        }
        return [WorkspaceSummarySchema.parse({ slug: ws.slug, name: ws.name, role: member.role })];
      });
  }

  /**
   * 校验用户是否属于目标工作区；校验通过后签发可信的 TenantRequestContext
   * 严禁跳过此步直接信任请求头或请求体里的 workspaceSlug
   */
  public resolveTenantContext(
    userId: string,
    requestedWorkspaceSlug: string,
  ): WorkspaceServiceResult<TenantRequestContext> {
    const slugCheck = WorkspaceSlugSchema.safeParse(requestedWorkspaceSlug);
    if (!slugCheck.success) {
      return this.problem(
        "https://teamflow.example.com/errors/validation",
        "工作区标识格式无效",
        400,
        "请求头中的工作区标识不符合格式规范",
        TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
      );
    }
    const member = this.members.find(
      (item) => item.userId === userId && item.workspaceSlug === slugCheck.data,
    );
    if (member === undefined) {
      return this.problem(
        "https://teamflow.example.com/errors/workspace-access-denied",
        "无权访问目标工作区",
        403,
        `用户 "${userId}" 不是工作区 "${slugCheck.data}" 的有效成员`,
        TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED,
      );
    }
    return {
      ok: true,
      data: Object.freeze({
        workspaceSlug: member.workspaceSlug,
        userId: member.userId,
        displayName: member.displayName,
        role: member.role,
      }),
    };
  }

  public inviteMember(
    rawInput: unknown,
    nowIso = new Date().toISOString(),
  ): WorkspaceServiceResult<WorkspaceInvite> {
    const tenant = requireTenantContext("WorkspaceMembershipService.inviteMember");
    if (!hasWorkspacePermission(tenant.role, "member:invite")) {
      return this.problem(
        "https://teamflow.example.com/errors/insufficient-role",
        "当前工作区角色无权邀请成员",
        403,
        `角色 "${tenant.role}" 缺少 "member:invite" 权限`,
        TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE,
      );
    }

    const parsed = InviteMemberInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      return this.problem(
        "https://teamflow.example.com/errors/validation",
        "邀请入参校验失败",
        400,
        detail,
        TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
      );
    }

    const token = `inv_${tenant.workspaceSlug}_${String(this.inviteSequence).padStart(4, "0")}`;
    this.inviteSequence += 1;
    const record: MutableInviteRecord = {
      token,
      workspaceSlug: tenant.workspaceSlug,
      email: parsed.data.email.toLowerCase(),
      role: parsed.data.role,
      status: "pending",
      invitedByUserId: tenant.userId,
      createdAt: nowIso,
    };
    this.invites.set(token, record);
    return { ok: true, data: WorkspaceInviteSchema.parse(record) };
  }

  public acceptInvite(
    token: string,
    user: { readonly userId: string; readonly email: string; readonly displayName: string },
    nowIso = new Date().toISOString(),
  ): WorkspaceServiceResult<WorkspaceMember> {
    const invite = this.invites.get(token);
    const normalizedEmail = user.email.trim().toLowerCase();
    if (invite === undefined || invite.status !== "pending" || invite.email !== normalizedEmail) {
      return this.problem(
        "https://teamflow.example.com/errors/invite-invalid",
        "邀请凭证无效或已失效",
        404,
        "邀请链接不存在、已被使用，或与当前登录邮箱不匹配",
        TEAMFLOW_ERROR_CODES.INVITE_INVALID_OR_EXPIRED,
      );
    }

    const existing = this.members.find(
      (m) => m.workspaceSlug === invite.workspaceSlug && m.userId === user.userId,
    );
    if (existing !== undefined) {
      // 领域不变量：防止工作区唯一 owner 通过接受低权限邀请被静默降级
      if (existing.role === "owner" && invite.role !== "owner") {
        const ownerCount = this.members.filter(
          (m) => m.workspaceSlug === invite.workspaceSlug && m.role === "owner",
        ).length;
        if (ownerCount <= 1) {
          return this.problem(
            "https://teamflow.example.com/errors/domain-invariant",
            "无法通过接受邀请降级最后一位工作区所有者",
            422,
            `工作区 "${invite.workspaceSlug}" 至少必须保留 1 位 owner`,
            TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION,
          );
        }
      }
      invite.status = "accepted";
      existing.role = invite.role;
      return { ok: true, data: WorkspaceMemberSchema.parse(existing) };
    }

    invite.status = "accepted";

    const member: MutableMemberRecord = {
      workspaceSlug: invite.workspaceSlug,
      userId: user.userId,
      email: normalizedEmail,
      displayName: user.displayName.trim(),
      role: invite.role,
      joinedAt: nowIso,
    };
    this.members.push(member);
    return { ok: true, data: WorkspaceMemberSchema.parse(member) };
  }

  public updateMemberRole(rawInput: unknown): WorkspaceServiceResult<WorkspaceMember> {
    const tenant = requireTenantContext("WorkspaceMembershipService.updateMemberRole");
    if (!hasWorkspacePermission(tenant.role, "member:manage_role")) {
      return this.problem(
        "https://teamflow.example.com/errors/insufficient-role",
        "当前工作区角色无权调整成员角色",
        403,
        `角色 "${tenant.role}" 缺少 "member:manage_role" 权限`,
        TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE,
      );
    }

    const parsed = UpdateMemberRoleInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      return this.problem(
        "https://teamflow.example.com/errors/validation",
        "角色变更入参校验失败",
        400,
        detail,
        TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
      );
    }

    const target = this.members.find(
      (m) => m.workspaceSlug === tenant.workspaceSlug && m.userId === parsed.data.targetUserId,
    );
    if (target === undefined) {
      return this.problem(
        "https://teamflow.example.com/errors/not-found",
        "工作区成员不存在",
        404,
        `当前工作区中未找到成员 "${parsed.data.targetUserId}"`,
        TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED,
      );
    }

    // 领域不变量：工作区至少必须保留 1 位 owner，防止出现无人能管理的“孤儿租户”
    if (target.role === "owner" && parsed.data.nextRole !== "owner") {
      const ownerCount = this.members.filter(
        (m) => m.workspaceSlug === tenant.workspaceSlug && m.role === "owner",
      ).length;
      if (ownerCount <= 1) {
        return this.problem(
          "https://teamflow.example.com/errors/domain-invariant",
          "无法降级最后一位工作区所有者",
          422,
          `工作区 "${tenant.workspaceSlug}" 至少必须保留 1 位 owner`,
          TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION,
        );
      }
    }

    target.role = parsed.data.nextRole;
    return { ok: true, data: WorkspaceMemberSchema.parse(target) };
  }

  public listCurrentWorkspaceMembers(): readonly WorkspaceMember[] {
    const tenant = requireTenantContext("WorkspaceMembershipService.listCurrentWorkspaceMembers");
    return this.members
      .filter((m) => m.workspaceSlug === tenant.workspaceSlug)
      .map((m) => WorkspaceMemberSchema.parse(m));
  }

  private problem(
    type: string,
    title: string,
    status: number,
    detail: string,
    code: ProblemDetails["code"],
  ): { readonly ok: false; readonly problem: ProblemDetails } {
    return {
      ok: false,
      problem: ProblemDetailsSchema.parse({ type, title, status, detail, code }),
    };
  }
}
