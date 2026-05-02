import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroceryItem } from '../../entities/grocery-item.entity';
import { Order } from '../../entities/order.entity';
import { OrderItem } from '../../entities/order-item.entity';
import { UserGroceryController } from './user-grocery.controller';
import { UserGroceryService } from './user-grocery.service';
import { OrderRepository } from '../../repositories/order.repository';

@Module({
  imports: [TypeOrmModule.forFeature([GroceryItem, Order, OrderItem])],
  controllers: [UserGroceryController],
  providers: [UserGroceryService, OrderRepository],
})
export class UserGroceryModule {}
