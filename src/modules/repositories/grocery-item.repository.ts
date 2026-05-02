import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { BaseRepository } from '../../common/repositories';
import { GroceryItem } from '../entities/grocery-item.entity';

@Injectable()
export class GroceryItemRepository extends BaseRepository<GroceryItem> {
  constructor(
    @InjectRepository(GroceryItem)
    private readonly groceryItemRepo: Repository<GroceryItem>,
  ) {
    super(groceryItemRepo);
  }

  async findAvailable(): Promise<GroceryItem[]> {
    return this.findAll({
      where: { deletedAt: IsNull() },
      relations: ['category'],
      order: { createdAt: 'DESC' },
    });
  }

  async findByCategoryId(categoryId: number): Promise<GroceryItem[]> {
    return this.findAll({
      where: { categoryId, deletedAt: IsNull() },
      relations: ['category'],
    });
  }

  async findByName(name: string): Promise<GroceryItem | null> {
    return this.findOne({ where: { name, deletedAt: IsNull() } });
  }

  async findActiveById(id: number): Promise<GroceryItem | null> {
    return this.findOne({
      where: { id, deletedAt: IsNull() } as any,
      relations: ['category'],
    });
  }

  async updateInventory(id: number, inventory: number): Promise<GroceryItem | null> {
    await this.repository.update(id, { inventory } as any);
    return this.findActiveById(id);
  }
}
