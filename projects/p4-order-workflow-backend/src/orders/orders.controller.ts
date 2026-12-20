import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe.js";
import { CreateOrderSchema, OrderIdParamSchema } from "./orders.schemas.js";
import { OrdersService } from "./orders.service.js";
import type { CreateOrderInput, OrderEntity } from "./orders.types.js";

@Controller("api/orders")
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly ordersService: OrdersService) {}

  @Get()
  listOrders(): { readonly items: readonly OrderEntity[] } {
    return { items: this.ordersService.listOrders() };
  }

  @Get(":id")
  getOrderById(
    @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
  ): OrderEntity {
    return this.ordersService.getOrderById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createOrder(
    @Body(new ZodValidationPipe(CreateOrderSchema)) dto: CreateOrderInput,
  ): OrderEntity {
    return this.ordersService.createOrder(dto);
  }
}
