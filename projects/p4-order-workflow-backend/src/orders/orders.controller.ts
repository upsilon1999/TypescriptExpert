import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import { CurrentActor, RequirePermissions } from "../auth/auth.decorators.js";
import type { AuthActor } from "../auth/auth.types.js";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe.js";
import { getRequestId, type FastifyLikeRequest } from "../common/request-id.js";
import {
  CreateOrderSchema,
  OrderDecisionSchema,
  OrderIdParamSchema,
} from "./orders.schemas.js";
import { OrdersService } from "./orders.service.js";
import type {
  CreateOrderInput,
  InventoryItemEntity,
  OrderDecisionInput,
  OrderEntity,
} from "./orders.types.js";

@Controller("api/orders")
@RequirePermissions("order:read")
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly ordersService: OrdersService) {}

  @Get()
  listOrders(@CurrentActor() actor: AuthActor): { readonly items: readonly OrderEntity[] } {
    return { items: this.ordersService.listOrders(actor) };
  }

  // 注意：静态路由 inventory 必须声明在动态路由 :id 之前，避免被 :id 参数吞掉
  @Get("inventory")
  async listInventory(): Promise<{ readonly items: readonly InventoryItemEntity[] }> {
    return { items: await this.ordersService.listInventory() };
  }

  @Get(":id")
  async getOrderById(
    @CurrentActor() actor: AuthActor,
    @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
    @Req() request: FastifyLikeRequest,
  ): Promise<OrderEntity> {
    return this.ordersService.getOrderById(actor, id, getRequestId(request));
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions("order:create")
  async createOrder(
    @CurrentActor() actor: AuthActor,
    @Body(new ZodValidationPipe(CreateOrderSchema)) dto: CreateOrderInput,
    @Req() request: FastifyLikeRequest,
  ): Promise<OrderEntity> {
    return this.ordersService.createOrder(actor, dto, getRequestId(request));
  }

  @Post(":id/approve")
  @HttpCode(HttpStatus.OK)
  @RequirePermissions("order:approve")
  async approveOrder(
    @CurrentActor() actor: AuthActor,
    @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(OrderDecisionSchema)) dto: OrderDecisionInput,
    @Req() request: FastifyLikeRequest,
  ): Promise<OrderEntity> {
    return this.ordersService.approveOrder(actor, id, dto, getRequestId(request));
  }

  @Post(":id/reject")
  @HttpCode(HttpStatus.OK)
  @RequirePermissions("order:reject")
  async rejectOrder(
    @CurrentActor() actor: AuthActor,
    @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(OrderDecisionSchema)) dto: OrderDecisionInput,
    @Req() request: FastifyLikeRequest,
  ): Promise<OrderEntity> {
    return this.ordersService.rejectOrder(actor, id, dto, getRequestId(request));
  }
}
