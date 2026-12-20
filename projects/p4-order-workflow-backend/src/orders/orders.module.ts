import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { INVENTORY_REPOSITORY, InMemoryInventoryRepository } from "./inventory.repository.js";
import { OrdersController } from "./orders.controller.js";
import { InMemoryOrderRepository, ORDER_REPOSITORY } from "./orders.repository.js";
import { OrdersService } from "./orders.service.js";

@Module({
  imports: [AuditModule],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    {
      provide: ORDER_REPOSITORY,
      useClass: InMemoryOrderRepository,
    },
    {
      provide: INVENTORY_REPOSITORY,
      useClass: InMemoryInventoryRepository,
    },
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
