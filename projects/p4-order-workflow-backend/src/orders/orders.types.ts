import type {
  CreateOrderInput as SchemaCreateOrderInput,
  OrderDecisionInput as SchemaOrderDecisionInput,
  OrderLineItemInput,
} from "./orders.schemas.js";

export type OrderStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED";

export type OrderLineItem = OrderLineItemInput;

export interface InventoryItemEntity {
  readonly sku: string;
  readonly name: string;
  readonly availableStock: number;
  readonly reservedStock: number;
  readonly version: number;
}

export interface OrderEntity {
  readonly id: string;
  readonly orderNo: string;
  readonly requesterId: string;
  readonly title: string;
  readonly totalCents: number;
  readonly status: OrderStatus;
  readonly version: number;
  readonly items?: readonly OrderLineItem[];
  readonly decidedBy?: string;
  readonly decisionComment?: string;
  readonly decidedAt?: string;
  readonly createdAt: string;
}

export type CreateOrderInput = SchemaCreateOrderInput;
export type OrderDecisionInput = SchemaOrderDecisionInput;
