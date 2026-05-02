import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../common/repositories';
import { OrderItem } from '../entities/order-item.entity';

@Injectable()
export class OrderItemRepository extends BaseRepository<OrderItem> {
  constructor(
    @InjectRepository(OrderItem)
    private readonly orderItemRepo: Repository<OrderItem>,
  ) {
    super(orderItemRepo);
  }

  async findByOrderId(orderId: number): Promise<OrderItem[]> {
    return this.findAll({
      where: { orderId },
      relations: ['groceryItem'],
    });
  }
}
