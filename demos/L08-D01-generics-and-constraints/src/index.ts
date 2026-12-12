// L08-D01：泛型函数、泛型接口、extends 约束与 keyof 索引取值最小化实验室

interface BookItem {
  readonly id: string;
  readonly title: string;
  readonly priceCents: number;
}

interface MemberItem {
  readonly id: string;
  readonly nickname: string;
  readonly level: number;
}

// ============================================================
// 实验 1：为什么需要泛型？保留精确类型 vs unknown 丢失类型
// ============================================================
console.log("=== 实验 1：为什么需要泛型？保留精确类型 vs unknown 丢失类型 ===");

// 反例思路：用 unknown 虽然安全，但装进盒子再拿出来时，原来的类型信息彻底丢了
function wrapWithUnknown(value: unknown, label: string): {
  readonly label: string;
  readonly data: unknown;
} {
  return { label, data: value };
}

// 正解：泛型接口（带类型占位符 <T> 的通用包装盒）
interface DataBox<T> {
  readonly label: string;
  readonly data: T;
}

// 正解：泛型函数，调用时编译器自动根据实参推导出 T 的具体类型
function wrapInBox<T>(value: T, label: string): DataBox<T> {
  return { label, data: value };
}

const unknownBox = wrapWithUnknown("typescript", "未知盒子");
// unknownBox.data 是 unknown，必须再次用 typeof 收窄才能调 .toUpperCase()
const unknownText =
  typeof unknownBox.data === "string" ? unknownBox.data.toUpperCase() : "非文本";

// 调用泛型函数时无需手写 <string> 或 <number>，TS 自动完成类型实参推导
const titleBox = wrapInBox("typescript", "书名盒子");
const priceBox = wrapInBox(4990, "价格盒子");

console.log(`  unknown 盒子经收窄后：${unknownBox.label} -> ${unknownText}`);
console.log(`  泛型 string 盒子直接调方法：${titleBox.label} -> ${titleBox.data.toUpperCase()}`);
console.log(`  泛型 number 盒子直接算价格：${priceBox.label} -> ¥${(priceBox.data / 100).toFixed(2)}`);

// ============================================================
// 实验 2：泛型约束 extends——给模具装上最低准入门槛
// ============================================================
console.log("\n=== 实验 2：泛型约束 extends——给模具装上最低准入门槛 ===");

// 最低准入门槛：只要包含只读字符串字段 id，就允许进入本函数
interface HasId {
  readonly id: string;
}

// Break-It Lab 1 改动点：尝试删掉下面的 "extends HasId"，观察 TS2339 报错
function findById<T extends HasId>(
  items: readonly T[],
  targetId: string,
): T | undefined {
  return items.find((item) => item.id === targetId);
}

const books: readonly BookItem[] = [
  { id: "BK-01", title: "TypeScript 实战笔记", priceCents: 6800 },
  { id: "BK-02", title: "全栈架构演进", priceCents: 8900 },
];

const members: readonly MemberItem[] = [
  { id: "MB-01", nickname: "阿明", level: 3 },
  { id: "MB-02", nickname: "小红", level: 5 },
];

const foundBook = findById(books, "BK-02");
const foundMember = findById(members, "MB-01");

// 关键收益：返回值保留了完整原始类型（BookItem / MemberItem），而非退化成只剩 id 的 HasId
if (foundBook !== undefined) {
  console.log(
    `  按编号找到书籍：[${foundBook.id}] ${foundBook.title}（¥${(foundBook.priceCents / 100).toFixed(2)}）`,
  );
}
if (foundMember !== undefined) {
  console.log(
    `  按编号找到会员：[${foundMember.id}] ${foundMember.nickname}（Lv.${foundMember.level}）`,
  );
}

// ============================================================
// 实验 3：keyof 与索引访问类型 T[K]——零拼错动态取值
// ============================================================
console.log("\n=== 实验 3：keyof 与索引访问类型 T[K]——零拼错动态取值 ===");

// K extends keyof T 规定：第二个参数 key 必须是 obj 真实拥有的属性名之一
// 返回值 T[K] 会自动变成对应属性在原对象里的精确类型
function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

const sampleBook: BookItem = {
  id: "BK-03",
  title: "clean code in ts",
  priceCents: 5500,
};

// Break-It Lab 2 改动点：尝试把 "title" 拼错成 "titl"，观察 TS2345 报错
const pickedTitle = getProperty(sampleBook, "title");
const pickedPrice = getProperty(sampleBook, "priceCents");

console.log(`  读取 title（精确推导为 string）：${pickedTitle.toUpperCase()}`);
console.log(`  读取 priceCents（精确推导为 number）：¥${(pickedPrice / 100).toFixed(2)}`);
