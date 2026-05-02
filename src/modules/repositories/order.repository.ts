import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../common/repositories';
import { Order } from '../entities/order.entity';

@Injectable()
export class OrderRepository extends BaseRepository<Order> {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
  ) {
    super(orderRepo);
  }

  async findByUserId(userId: number): Promise<Order[]> {
    return this.findAll({
      where: { userId },
      relations: ['orderItems', 'orderItems.groceryItem', 'orderItems.groceryItem.category'],
      order: { createdAt: 'DESC' },
    });
  }

  async findByIdWithItems(id: number): Promise<Order | null> {
    return this.findOne({
      where: { id },
      relations: ['orderItems', 'orderItems.groceryItem', 'orderItems.groceryItem.category'],
    });
  }
}
