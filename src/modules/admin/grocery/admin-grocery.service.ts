import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { GroceryItemRepository, CategoryRepository } from '../../repositories';
import { CreateGroceryItemDto, UpdateGroceryItemDto, UpdateInventoryDto } from './dto';
import { RedisCacheService } from '../../../common/cache';
import { GROCERY_LIST_CACHE_KEY } from '../../user/grocery/user-grocery.service';

@Injectable()
export class AdminGroceryService {
  constructor(
    private readonly groceryItemRepo: GroceryItemRepository,
    private readonly categoryRepo: CategoryRepository,
    private readonly redisCacheService: RedisCacheService,
  ) {}

  async create(dto: CreateGroceryItemDto) {
    // Validate category exists
    const category = await this.categoryRepo.findById(dto.categoryId);
    if (!category) {
      throw new NotFoundException(`Category with ID ${dto.categoryId} not found`);
    }

    // Check for duplicate name
    const existing = await this.groceryItemRepo.findByName(dto.name);
    if (existing) {
      throw new ConflictException(`Grocery item "${dto.name}" already exists`);
    }

    const item = await this.groceryItemRepo.create(dto);
    await this.redisCacheService.del(GROCERY_LIST_CACHE_KEY);
    return item;
  }

  async findAll() {
    return this.groceryItemRepo.findAvailable();
  }

  async findOne(id: number) {
    const item = await this.groceryItemRepo.findActiveById(id);
    if (!item) {
      throw new NotFoundException(`Grocery item with ID ${id} not found`);
    }
    return item;
  }

  async update(id: number, dto: UpdateGroceryItemDto) {
    // Ensure item exists and is not soft-deleted
    await this.findOne(id);

    // Reject empty updates
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided to update');
    }

    // Validate category if being changed
    if (dto.categoryId) {
      const category = await this.categoryRepo.findById(dto.categoryId);
      if (!category) {
        throw new NotFoundException(`Category with ID ${dto.categoryId} not found`);
      }
    }

    // If name is being changed, check for duplicates
    if (dto.name) {
      const existing = await this.groceryItemRepo.findByName(dto.name);
      if (existing && existing.id !== id) {
        throw new ConflictException(`Grocery item "${dto.name}" already exists`);
      }
    }

    const updated = await this.groceryItemRepo.update(id, dto);
    await this.redisCacheService.del(GROCERY_LIST_CACHE_KEY);
    return updated;
  }

  async remove(id: number) {
    // Ensure item exists
    await this.findOne(id);

    // Soft delete — preserves order history
    const deleted = await this.groceryItemRepo.softDelete(id);
    if (!deleted) {
      throw new NotFoundException(`Grocery item with ID ${id} not found`);
    }

    await this.redisCacheService.del(GROCERY_LIST_CACHE_KEY);
    return { message: `Grocery item with ID ${id} has been removed` };
  }

  async updateInventory(id: number, dto: UpdateInventoryDto) {
    // Ensure item exists
    await this.findOne(id);

    const result = await this.groceryItemRepo.updateInventory(id, dto.inventory);
    await this.redisCacheService.del(GROCERY_LIST_CACHE_KEY);
    return result;
  }
}
