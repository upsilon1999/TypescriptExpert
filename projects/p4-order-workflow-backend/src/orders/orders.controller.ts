import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import { OrdersService } from "./orders.service.js";
import type { CreateOrderInput, OrderEntity } from "./orders.types.js";

@Controller("api/orders")
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly ordersService: OrdersService) {}

  @Get()
  listOrders(): { readonly items: readonly OrderEntity[] } {
    return { items: this.ordersService.listOrders() };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createOrder(@Body() body?: Partial<CreateOrderInput>): OrderEntity {
    const payload = body ?? {};
    return this.ordersService.createOrder({
      requesterId: typeof payload.requesterId === "string" ? payload.requesterId : "",
      title: typeof payload.title === "string" ? payload.title : "",
      totalCents: typeof payload.totalCents === "number" ? payload.totalCents : Number.NaN,
    });
  }
}
