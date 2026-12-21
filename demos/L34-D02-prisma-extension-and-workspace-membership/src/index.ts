import { pathToFileURL } from "node:url";

export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";
export type QueryOperation = "findMany" | "findFirst" | "updateMany" | "findUnique";

export interface QueryPayload {
  readonly model: "Task";
  readonly operation: QueryOperation;
  readonly where: Readonly<Record<string, string>>;
}
export class UnsafeTenantQueryError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "UnsafeTenantQueryError";
  }
}
export class MembershipPolicyError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "MembershipPolicyError";
  }
}

/** 模拟 Prisma Client Extension ($extends) 查询拦截：阻断裸 findUnique + 强制覆写 tenantId */
export function applyTenantExtension(activeTenantId: string, payload: QueryPayload): QueryPayload {
  if (payload.operation === "findUnique") {
    throw new UnsafeTenantQueryError(
      `禁止在多租户模型 ${payload.model} 上直接调用裸 findUnique，请改用 findFirst 或复合唯一键`,
    );
  }
  return { ...payload, where: { ...payload.where, tenantId: activeTenantId } };
}

export interface MembershipRecord {
  readonly userId: string;
  readonly workspaceSlug: string;
  role: WorkspaceRole;
}
const ROLE_CAN_ARCHIVE: Readonly<Record<WorkspaceRole, boolean>> = {
  owner: true,
  admin: true,
  member: false,
  viewer: false,
};

export class WorkspaceMembershipDirectory {
  private readonly members: MembershipRecord[];

  public constructor(initial: readonly MembershipRecord[]) {
    this.members = initial.map((m) => ({ ...m }));
  }

  public switchWorkspace(userId: string, workspaceSlug: string): MembershipRecord {
    const found = this.members.find((m) => m.userId === userId && m.workspaceSlug === workspaceSlug);
    if (found === undefined) {
      throw new MembershipPolicyError(`用户 ${userId} 不是工作区 "${workspaceSlug}" 的成员（403）`);
    }
    return { ...found };
  }

  public canArchiveTask(role: WorkspaceRole): boolean {
    return ROLE_CAN_ARCHIVE[role];
  }

  public changeRole(workspaceSlug: string, targetUserId: string, nextRole: WorkspaceRole): MembershipRecord {
    const target = this.members.find((m) => m.workspaceSlug === workspaceSlug && m.userId === targetUserId);
    if (target === undefined) {
      throw new MembershipPolicyError(`目标成员 ${targetUserId} 不存在于工作区 "${workspaceSlug}"`);
    }
    if (target.role === "owner" && nextRole !== "owner") {
      const ownerCount = this.members.filter((m) => m.workspaceSlug === workspaceSlug && m.role === "owner").length;
      if (ownerCount <= 1) {
        throw new MembershipPolicyError(`拒绝降级：工作区 "${workspaceSlug}" 至少必须保留 1 位 owner`);
      }
    }
    target.role = nextRole;
    return { ...target };
  }
}

function main(): void {
  console.log("=== 实验 1：Prisma Client Extension 风格拦截器自动注入 tenantId 与阻断裸 findUnique ===");
  const rewritten = applyTenantExtension("acme", {
    model: "Task",
    operation: "findFirst",
    where: { id: "TF-0002", tenantId: "beta" },
  });
  console.log(`改写后 where 条件: ${JSON.stringify(rewritten.where)}（伪造 tenantId 已被覆盖）`);
  try {
    applyTenantExtension("acme", { model: "Task", operation: "findUnique", where: { id: "TF-0002" } });
  } catch (err) {
    if (err instanceof UnsafeTenantQueryError) {
      console.log(`裸 findUnique 拦截结果: ${err.message}`);
    }
  }

  console.log("\n=== 实验 2：同一用户跨工作区切换上下文，权限实时随工作区角色收紧 ===");
  const directory = new WorkspaceMembershipDirectory([
    { userId: "u-alice", workspaceSlug: "acme", role: "owner" },
    { userId: "u-alice", workspaceSlug: "beta", role: "viewer" },
  ]);
  const inAcme = directory.switchWorkspace("u-alice", "acme");
  const inBeta = directory.switchWorkspace("u-alice", "beta");
  console.log(`u-alice 在 acme 角色=${inAcme.role}，允许归档=${String(directory.canArchiveTask(inAcme.role))}`);
  console.log(`u-alice 在 beta 角色=${inBeta.role}，允许归档=${String(directory.canArchiveTask(inBeta.role))}`);

  console.log("\n=== 实验 3：成员角色变更与“最后一位 Owner 保护”领域不变量 ===");
  try {
    directory.changeRole("acme", "u-alice", "member");
  } catch (err) {
    if (err instanceof MembershipPolicyError) {
      console.log(`降级最后一位 owner 拦截结果: ${err.message}`);
    }
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
