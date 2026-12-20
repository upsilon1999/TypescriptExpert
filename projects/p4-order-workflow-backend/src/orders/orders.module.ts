import { Module } from "@nestjs/common";
import { OrdersController } from "./orders.controller.js";
import { InMemoryOrderRepository, ORDER_REPOSITORY } from "./orders.repository.js";
import { OrdersService } from "./orders.service.js";

@Module({
  controllers: [OrdersController],
  providers: [
    OrdersService,
    {
      provide: ORDER_REPOSITORY,
      useClass: InMemoryOrderRepository,
    },
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
