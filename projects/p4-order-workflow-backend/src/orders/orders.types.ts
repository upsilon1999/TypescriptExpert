import type {
  ApprovalQueueQueryInput as SchemaApprovalQueueQueryInput,
  CreateOrderInput as SchemaCreateOrderInput,
  ListOrdersQueryInput as SchemaListOrdersQueryInput,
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

export interface OrderCursorPayload {
  readonly createdAt: string;
  readonly id: string;
}

export interface OrderSearchFilters {
  readonly status?: OrderStatus;
  readonly requesterId?: string;
  readonly excludeRequesterId?: string;
  readonly minCents?: number;
  readonly maxCents?: number;
  readonly cursor?: OrderCursorPayload;
  readonly limit: number;
}

export interface OrderPageMeta {
  readonly limit: number;
  readonly hasNextPage: boolean;
  readonly nextCursor: string | null;
}

export interface OrderQueryPlanHint {
  readonly strategy: "INDEX_SCAN" | "SEQ_SCAN";
  readonly indexName: string | null;
  readonly scannedRows: number;
  readonly totalRows: number;
  readonly usesKeysetPagination: boolean;
}

export interface OrderPageResult {
  readonly items: readonly OrderEntity[];
  readonly pageInfo: OrderPageMeta;
  readonly queryPlan: OrderQueryPlanHint;
}

export type CreateOrderInput = SchemaCreateOrderInput;
export type OrderDecisionInput = SchemaOrderDecisionInput;
export type ListOrdersQueryInput = SchemaListOrdersQueryInput;
export type ApprovalQueueQueryInput = SchemaApprovalQueueQueryInput;
