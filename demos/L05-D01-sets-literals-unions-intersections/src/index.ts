// === 实验 1：const 锁定字面量集合 vs let 自动拓宽 ===
// const 永不换绑，TS 自动把它推导为只含 1 个值的“字面量类型”："alipay"
const fixedMethod = "alipay";
// let 未来可能被重新赋值，TS 会自动把它的类型拓宽（Type Widening）为宽泛的 string
let flexibleMethod = "alipay";

type PaymentMethod = "alipay" | "wechat" | "card";

function printPaymentLabel(method: PaymentMethod): string {
  if (method === "alipay") {
    return "支付宝";
  }
  if (method === "wechat") {
    return "微信支付";
  }
  return "银行卡";
}

console.log("=== 实验 1：const 锁定字面量集合 vs let 自动拓宽 ===");
// fixedMethod 的类型是单元素集合 "alipay"，它是 PaymentMethod 的子集，所以直接通过！
console.log(`const 字面量传入通过：${fixedMethod} -> ${printPaymentLabel(fixedMethod)}`);
// 如果直接把未标注的 let 变量 flexibleMethod（已被拓宽为 string）传给 printPaymentLabel，TS 会报 TS2345！
// 正确做法：给 let 变量显式标注精确集合类型
let explicitMethod: PaymentMethod = "wechat";
explicitMethod = "card";
console.log(
  `显式标注的 let 变量安全切换：${explicitMethod} -> ${printPaymentLabel(explicitMethod)}（未标注的 flexibleMethod 当前值："${flexibleMethod}"，类型已拓宽为宽泛 string）`,
);

// === 实验 2：字面量联合类型（|）把非法拼写挡在编译期 ===
console.log("\n=== 实验 2：字面量联合类型（|）把非法拼写挡在编译期 ===");
// 动手改错实验 A 位置：把下面的 "alipay" 临时改成拼错的 "aliPay" 或 "bitcoin"
const payMethod: PaymentMethod = "alipay";
console.log(`本次结账方式：${payMethod}（${printPaymentLabel(payMethod)}）`);

// === 实验 3：联合类型（string | number）必须先收窄才能调用专属方法 ===
type CouponInput = string | number;

function formatCouponCode(input: CouponInput): string {
  // 在 if 之前，input 可能是 string 也可能是 number，直接调 .toUpperCase() 或 .toFixed() 都会被 TS 拦截！
  if (typeof input === "string") {
    // 走进这里后，TS 把 input 的集合收窄为 string，可以安全调用去空格 .trim() 和转大写 .toUpperCase()
    return `优惠券码：${input.trim().toUpperCase()}`;
  }
  // 走到这里后，TS 知道剩下的只可能是 number，可以安全调用保留两位小数 .toFixed(2)
  return `立减金额：¥${input.toFixed(2)}`;
}

console.log("\n=== 实验 3：联合类型（string | number）必须先收窄才能调用专属方法 ===");
console.log(formatCouponCode("  vip2026  "));
console.log(formatCouponCode(15));

// === 实验 4：交叉类型（&）组合多套对象契约（集合缩小，字段齐全） ===
type TicketCore = {
  ticketId: string;
  title: string;
};

type AuditInfo = {
  createdBy: string;
  createdAt: string;
};

// 对象交叉：同时满足 TicketCore 和 AuditInfo 两套约束，合法成员必须填齐两边全部字段！
type AuditedTicket = TicketCore & AuditInfo;

// 对比：对互不相交的两个原始类型做交叉，没有任何值既是 string 又是 number，结果是空集 never
type ImpossibleValue = string & number;
const emptySetList: ImpossibleValue[] = [];

console.log("\n=== 实验 4：交叉类型（&）组合多套对象契约（集合缩小，字段齐全） ===");
// 动手改错实验 B 位置：临时注释掉下面对象中的 createdBy 行，观察 TS2322 缺字段报错
const ticket: AuditedTicket = {
  ticketId: "TK-001",
  title: "修复登录按钮样式",
  createdBy: "小李",
  createdAt: "2026-12-12",
};

console.log(
  `工单 [${ticket.ticketId}] "${ticket.title}" | 创建人：${ticket.createdBy} | 日期：${ticket.createdAt}`,
);
console.log(
  `string & number 交叉结果是空集 never，空集数组只能保持 0 个元素，当前长度：${emptySetList.length}`,
);
