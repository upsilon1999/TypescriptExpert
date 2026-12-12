type SimpleProfile = {
  name: string;
  city: string;
};

type MemberAccount = {
  name: string;
  tags: string[];
  address: {
    city: string;
    zipCode: string;
  };
};

// === 实验 1：原始值赋值（手抄便利贴，各自独立） ===
console.log("=== 实验 1：原始值赋值（手抄便利贴，互不影响） ===");
const scoreA = 80;
let scoreB = scoreA; // 把数字 80 原封不动抄写到一张新便利贴 scoreB 上
scoreB = 95; // 只涂改了 scoreB 这张便利贴

console.log(`scoreA = ${scoreA}（未受影响），scoreB = ${scoreB}`);
console.log(`scoreA === scoreB ? ${scoreA === scoreB}`);

const explicitEmpty: null = null; // 程序员主动声明“这里明确为空”
const notAssignedYet: undefined = undefined; // 系统默认的“尚未赋值/缺失”
console.log(`null === undefined ? ${explicitEmpty === notAssignedYet}`);
console.log(`typeof null = "${typeof explicitEmpty}"（历史遗留怪癖，但 null 本质仍是原始值！）`);

// === 实验 2：引用类型赋值（配同号钥匙，隔山打牛）+ const 真相 + === 对比 ===
console.log("\n=== 实验 2：引用类型赋值（配同号钥匙）+ const 真相 + === 对比 ===");
const profileA: SimpleProfile = { name: "小明", city: "上海" };
const profileB = profileA; // 并没有复制新对象，而是配了一把指向同一个储物柜的钥匙！

// 哪怕 profileA 和 profileB 都用 const 声明，依然可以通过钥匙修改柜子里的属性
profileB.city = "北京";

// profileC 长得和 profileA 一模一样，但它是单独新建的另一个储物柜
const profileC: SimpleProfile = { name: "小明", city: "北京" };

console.log(`修改 profileB.city 后 -> profileA.city = "${profileA.city}"（隔山打牛被改掉了！）`);
console.log(`profileA === profileB ? ${profileA === profileB}（同一把钥匙 -> true）`);
console.log(`profileA === profileC ? ${profileA === profileC}（长相相同但钥匙不同 -> false）`);

// === 实验 3：函数传参的隐蔽副作用（原地修改外部对象） ===
console.log("\n=== 实验 3：函数传参（原始值安全拷贝 vs 对象引用隐蔽副作用） ===");
function tryDoubleNumber(price: number): number {
  // 哪怕在函数内部直接把参数 price 改翻倍，改的也只是手抄过来的新便利贴，完全伤不到外面的 baseFee
  price = price * 2;
  return price;
}

function relocateProfileInPlace(profile: SimpleProfile, nextCity: string): void {
  // 危险示范：直接原地修改外部传进来的对象属性（产生了“副作用”）
  profile.city = nextCity;
}

const baseFee = 50;
const doubledFee = tryDoubleNumber(baseFee);
console.log(`传入数字后 -> 原 baseFee = ${baseFee}（不变），返回值 doubledFee = ${doubledFee}`);

const memberProfile: SimpleProfile = { name: "小红", city: "杭州" };
relocateProfileInPlace(memberProfile, "成都");
console.log(`传入对象后 -> 原 memberProfile.city = "${memberProfile.city}"（被函数偷偷改掉了！）`);

// === 实验 4：浅拷贝（{ ...obj }）的嵌套大坑 vs structuredClone() 彻底深拷贝 ===
console.log("\n=== 实验 4：浅拷贝 ({ ...obj }) 嵌套陷阱 vs structuredClone() 深拷贝 ===");
const nestedAccount: MemberAccount = {
  name: "小刚",
  tags: ["VIP"],
  address: { city: "上海", zipCode: "200000" },
};

// 浅拷贝：只把最外层壳子抄了一遍，内层 address 和 tags 依然共用旧钥匙！
const shallowCopy: MemberAccount = { ...nestedAccount };
shallowCopy.name = "小刚（浅拷贝副本）";
shallowCopy.address.city = "深圳";
shallowCopy.tags.push("新标签");

console.log("[浅拷贝测试]");
console.log(`  原对象 name = "${nestedAccount.name}"（第一层确实没变）`);
console.log(`  原对象 address.city = "${nestedAccount.address.city}"（内层对象依然隔山打牛！）`);
console.log(`  原对象 tags = [${nestedAccount.tags.join(", ")}]（内层数组同样被污染！）`);
console.log(`  shallowCopy.address === nestedAccount.address ? ${shallowCopy.address === nestedAccount.address}`);

const safeAccount: MemberAccount = {
  name: "小丽",
  tags: ["VIP"],
  address: { city: "上海", zipCode: "200000" },
};

// 深拷贝：structuredClone 会把所有嵌套的对象与数组彻底克隆出全新独立储物柜
const deepCopy: MemberAccount = structuredClone(safeAccount);
deepCopy.name = "小丽（深拷贝副本）";
deepCopy.address.city = "深圳";
deepCopy.tags.push("新标签");

console.log("[深拷贝测试]");
console.log(`  原对象 name = "${safeAccount.name}"（安全未变）`);
console.log(`  原对象 address.city = "${safeAccount.address.city}"（内层对象安全隔离！）`);
console.log(`  原对象 tags = [${safeAccount.tags.join(", ")}]（内层数组安全隔离！）`);
console.log(`  deepCopy.address === safeAccount.address ? ${deepCopy.address === safeAccount.address}`);
