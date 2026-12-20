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
import type { CreateOrderInput, OrderDecisionInput, OrderEntity } from "./orders.types.js";

@Controller("api/orders")
@RequirePermissions("order:read")
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly ordersService: OrdersService) {}

  @Get()
  listOrders(@CurrentActor() actor: AuthActor): { readonly items: readonly OrderEntity[] } {
    return { items: this.ordersService.listOrders(actor) };
  }

  @Get(":id")
  getOrderById(
    @CurrentActor() actor: AuthActor,
    @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
    @Req() request: FastifyLikeRequest,
  ): OrderEntity {
    return this.ordersService.getOrderById(actor, id, getRequestId(request));
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions("order:create")
  createOrder(
    @CurrentActor() actor: AuthActor,
    @Body(new ZodValidationPipe(CreateOrderSchema)) dto: CreateOrderInput,
    @Req() request: FastifyLikeRequest,
  ): OrderEntity {
    return this.ordersService.createOrder(actor, dto, getRequestId(request));
  }

  @Post(":id/approve")
  @HttpCode(HttpStatus.OK)
  @RequirePermissions("order:approve")
  approveOrder(
    @CurrentActor() actor: AuthActor,
    @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(OrderDecisionSchema)) dto: OrderDecisionInput,
    @Req() request: FastifyLikeRequest,
  ): OrderEntity {
    return this.ordersService.approveOrder(actor, id, dto, getRequestId(request));
  }

  @Post(":id/reject")
  @HttpCode(HttpStatus.OK)
  @RequirePermissions("order:reject")
  rejectOrder(
    @CurrentActor() actor: AuthActor,
    @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(OrderDecisionSchema)) dto: OrderDecisionInput,
    @Req() request: FastifyLikeRequest,
  ): OrderEntity {
    return this.ordersService.rejectOrder(actor, id, dto, getRequestId(request));
  }
}
