import type {
  CreateOrderInput as SchemaCreateOrderInput,
  OrderDecisionInput as SchemaOrderDecisionInput,
} from "./orders.schemas.js";

export type OrderStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface OrderEntity {
  readonly id: string;
  readonly orderNo: string;
  readonly requesterId: string;
  readonly title: string;
  readonly totalCents: number;
  readonly status: OrderStatus;
  readonly decidedBy?: string;
  readonly decisionComment?: string;
  readonly decidedAt?: string;
  readonly createdAt: string;
}

export type CreateOrderInput = SchemaCreateOrderInput;
export type OrderDecisionInput = SchemaOrderDecisionInput;
