import { TaskEntity } from "../domain/task-entity.js";
import { requireTenantContext } from "./tenant-context.js";

/**
 * 租户强制隔离工单仓储（Tenant-Scoped Repository）
 *
 * 安全设计原则：
 * 1. 所有常规读/写方法均自动从 AsyncLocalStorage 强制获取当前可信 workspaceSlug
 * 2. 拒绝将非本租户实体写入当前上下文，防止跨租户污染
 * 3. 按 ID 查找时，若记录属于其他租户，一律返回 undefined（隐蔽式 404，杜绝 ID 枚举泄露）
 */
export class TenantScopedTaskRepository {
  private readonly records = new Map<string, TaskEntity>();

  public save(entity: TaskEntity): void {
    const tenant = requireTenantContext("TenantScopedTaskRepository.save");
    if (entity.workspaceSlug !== tenant.workspaceSlug) {
      throw new Error(
        `跨租户写入熔断：上下文租户 "${tenant.workspaceSlug}" 禁止保存属于 "${entity.workspaceSlug}" 的工单`,
      );
    }
    this.records.set(entity.id, entity);
  }

  public findById(taskId: string): TaskEntity | undefined {
    const tenant = requireTenantContext("TenantScopedTaskRepository.findById");
    const entity = this.records.get(taskId);
    if (entity === undefined || entity.workspaceSlug !== tenant.workspaceSlug) {
      return undefined;
    }
    return entity;
  }

  public listAll(): readonly TaskEntity[] {
    const tenant = requireTenantContext("TenantScopedTaskRepository.listAll");
    return [...this.records.values()].filter(
      (entity) => entity.workspaceSlug === tenant.workspaceSlug,
    );
  }

  /**
   * 仅限系统级健康探针使用的全局统计（显式命名为 AcrossTenants，方便安全审计检索）
   */
  public countAllAcrossTenantsForHealth(): number {
    return this.records.size;
  }
}
