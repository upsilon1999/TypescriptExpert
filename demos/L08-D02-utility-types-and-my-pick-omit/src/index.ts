// L08-D02：五大高频内置工具类型与手写简化版 MyPick / 强约束 MyOmit 实验室

type UserRole = "admin" | "member" | "viewer";

interface UserAccount {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly role: UserRole;
  readonly passwordHash: string;
}

const fullAccount: UserAccount = {
  id: "U-101",
  username: "lin_dev",
  email: "lin@example.com",
  role: "member",
  passwordHash: "argon2$secret_hash_do_not_expose",
};

// ============================================================
// 实验 1：Partial / Pick / Omit 零复制派生业务契约
// ============================================================
console.log("=== 实验 1：Partial / Pick / Omit 零复制派生业务契约 ===");

// 1. Partial<T>：把所有顶层字段变成可选，适合“只传需要修改的少数几个字段”
type UserUpdatePatch = Partial<UserAccount>;

// 2. Pick<T, K>：按白名单只摘抄展示卡片必需的 3 个字段
type UserBadge = Pick<UserAccount, "id" | "username" | "role">;

// 3. Omit<T, K>：按黑名单剔除敏感的 passwordHash 字段
type PublicUser = Omit<UserAccount, "passwordHash">;

function applyUserPatch(
  user: UserAccount,
  patch: UserUpdatePatch,
): UserAccount {
  return { ...user, ...patch };
}

// 关键安全边界：Omit 仅在编译期生效，运行期必须显式挑选公开字段构造新对象，才能真正脱敏
function toPublicUser(user: UserAccount): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  };
}

const updatedAccount = applyUserPatch(fullAccount, { email: "lin.new@example.com" });
const badge: UserBadge = { id: updatedAccount.id, username: updatedAccount.username, role: updatedAccount.role };
const publicUser = toPublicUser(updatedAccount);

console.log(`  Partial 更新后邮箱：${updatedAccount.email}（原对象未变：${fullAccount.email}）`);
console.log(`  Pick 展示卡片：${badge.id} | ${badge.username} | ${badge.role}`);
console.log(`  Omit 运行时脱敏校验：publicUser 是否含 passwordHash -> ${"passwordHash" in publicUser}`);

// ============================================================
// 实验 2：Record 强制全覆盖字典与 ReturnType 零手写提取
// ============================================================
console.log("\n=== 实验 2：Record 强制全覆盖字典与 ReturnType 零手写提取 ===");

// Break-It Lab 1 改动点：尝试删掉下面的 viewer 一行，观察 TS2741 漏键报错
const ROLE_LABELS: Record<UserRole, string> = {
  admin: "系统管理员",
  member: "正式成员",
  viewer: "只读成员",
};

function buildUserSummary(user: PublicUser) {
  return {
    headline: `${user.username}（${ROLE_LABELS[user.role]}）`,
    contact: user.email,
  };
}

// 类型空间的 typeof 提取函数签名，ReturnType 再自动取出其返回值类型
type UserSummary = ReturnType<typeof buildUserSummary>;

const summary: UserSummary = buildUserSummary(publicUser);
console.log(`  Record 角色中文标签：${ROLE_LABELS[publicUser.role]}`);
console.log(`  ReturnType 自动同步结果：${summary.headline} | ${summary.contact}`);

// ============================================================
// 实验 3：揭开黑盒——手写简化版 MyPick 与强约束 MyOmit
// ============================================================
console.log("\n=== 实验 3：揭开黑盒——手写简化版 MyPick 与强约束 MyOmit ===");

// [P in K] 像编译期键名遍历：把白名单 K 里的每个键名 P 依次抄成新对象的属性
type MyPick<T, K extends keyof T> = {
  [P in K]: T[P];
};

// 强约束版 MyOmit：额外限定 K extends keyof T，比官方 Omit 更防呆（拼错键名立刻报错！）
type MyOmit<T, K extends keyof T> = MyPick<T, Exclude<keyof T, K>>;

type CustomBadge = MyPick<UserAccount, "id" | "username">;
// Break-It Lab 2 改动点：尝试把 "passwordHash" 拼错成 "passwordHsh"，观察 TS2344 报错
type SafePublicUser = MyOmit<UserAccount, "passwordHash">;

const customBadge: CustomBadge = {
  id: publicUser.id,
  username: publicUser.username,
};
const safeUser: SafePublicUser = {
  id: publicUser.id,
  username: publicUser.username,
  email: publicUser.email,
  role: publicUser.role,
};

console.log(`  MyPick 卡片：[${customBadge.id}] ${customBadge.username}`);
console.log(`  MyOmit 安全用户：${safeUser.username} <${safeUser.email}>`);
