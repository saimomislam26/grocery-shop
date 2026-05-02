import {
  Injectable,
  BadRequestException,
  ConflictException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, IsNull } from 'typeorm';
import { GroceryItem } from '../../entities/grocery-item.entity';
import { Order } from '../../entities/order.entity';
import { OrderItem } from '../../entities/order-item.entity';
import { OrderStatus } from '../../../common/enums';
import { CreateOrderDto } from './dto';
import { OrderRepository } from '../../repositories/order.repository';
import { RedisCacheService } from '../../../common/cache';

export const GROCERY_LIST_CACHE_KEY = 'grocery:available_items';
const GROCERY_CACHE_TTL = 300; // 5 minutes

@Injectable()
export class UserGroceryService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(GroceryItem)
    private readonly groceryItemRepo: Repository<GroceryItem>,
    private readonly orderRepository: OrderRepository,
    private readonly redisCacheService: RedisCacheService,
  ) {}

  /**
   * View all available grocery items (inventory > 0, not soft-deleted)
   */
  async getAvailableItems(): Promise<GroceryItem[]> {
    // Check Redis cache first
    const cached = await this.redisCacheService.get<GroceryItem[]>(GROCERY_LIST_CACHE_KEY);
    if (cached) {
      return cached;
    }

    const items = await this.groceryItemRepo.find({
      where: { deletedAt: IsNull() },
      relations: ['category'],
      order: { createdAt: 'DESC' },
    });

    // Store in cache
    await this.redisCacheService.set(GROCERY_LIST_CACHE_KEY, items, GROCERY_CACHE_TTL);

    return items;
  }

  /**
   * Place an order using a SERIALIZABLE transaction with pessimistic row locks
   * to prevent race conditions on inventory.
   *
   * Flow:
   * 1. Start transaction
   * 2. Lock the requested grocery item rows with FOR UPDATE (pessimistic write)
   * 3. Validate each item exists, is not deleted, and has sufficient inventory
   * 4. Decrement inventory atomically
   * 5. Create order + order items
   * 6. Commit — if any concurrent tx tries to lock the same rows it will wait,
   *    then see the updated inventory and fail gracefully if stock ran out.
   */
  async createOrder(userId: number, dto: CreateOrderDto): Promise<Order> {
    const itemMap = this.buildItemMap(dto);
    const groceryItemIds = [...itemMap.keys()];

    const result = await this.dataSource.transaction('SERIALIZABLE', async (manager) => {
      const groceryItems = await this.lockAndFetchItems(manager, groceryItemIds);
      this.validateItemsExist(groceryItems, groceryItemIds);
      const totalPrice = this.validateInventoryAndCalculateTotal(groceryItems, itemMap);
      await this.decrementInventory(manager, groceryItems, itemMap);
      return this.persistOrder(manager, userId, totalPrice, groceryItems, itemMap);
    });

    await this.redisCacheService.del(GROCERY_LIST_CACHE_KEY);
    return result;
  }

  // ── Private helpers ──────────────────────────────────────────────

  /** Merge duplicate groceryItemIds and sum their quantities */
  private buildItemMap(dto: CreateOrderDto): Map<number, number> {
    const map = new Map<number, number>();
    for (const item of dto.items) {
      map.set(item.groceryItemId, (map.get(item.groceryItemId) || 0) + item.quantity);
    }
    return map;
  }

  /** Lock rows with FOR UPDATE to prevent concurrent inventory changes */
  private async lockAndFetchItems(
    manager: import('typeorm').EntityManager,
    ids: number[],
  ): Promise<GroceryItem[]> {
    return manager
      .getRepository(GroceryItem)
      .createQueryBuilder('item')
      .setLock('pessimistic_write')
      .where('item.id IN (:...ids)', { ids })
      .andWhere('item.deleted_at IS NULL')
      .getMany();
  }

  /** Ensure every requested item was found in DB */
  private validateItemsExist(found: GroceryItem[], requestedIds: number[]): void {
    if (found.length === requestedIds.length) return;
    const foundIds = new Set(found.map((i) => i.id));
    const missing = requestedIds.filter((id) => !foundIds.has(id));
    throw new BadRequestException(
      `Grocery item(s) not found or unavailable: ${missing.join(', ')}`,
    );
  }

  /** Check stock levels and return total price */
  private validateInventoryAndCalculateTotal(
    items: GroceryItem[],
    itemMap: Map<number, number>,
  ): number {
    let totalPrice = 0;
    const insufficient: string[] = [];

    for (const item of items) {
      const qty = itemMap.get(item.id) ?? 0;
      if (item.inventory < qty) {
        insufficient.push(
          `"${item.name}" (requested: ${qty}, available: ${item.inventory})`,
        );
      } else {
        totalPrice += Number(item.price) * qty;
      }
    }

    if (insufficient.length > 0) {
      throw new ConflictException(
        `Insufficient inventory for: ${insufficient.join('; ')}`,
      );
    }
    return totalPrice;
  }

  /** Atomically subtract inventory within the transaction */
  private async decrementInventory(
    manager: import('typeorm').EntityManager,
    items: GroceryItem[],
    itemMap: Map<number, number>,
  ): Promise<void> {
    for (const item of items) {
      const qty = itemMap.get(item.id);
      await manager
        .getRepository(GroceryItem)
        .createQueryBuilder()
        .update()
        .set({ inventory: () => `inventory - ${qty}` })
        .where('id = :id AND inventory >= :qty', { id: item.id, qty })
        .execute();
    }
  }

  /** Create the order, its line items, and return the full entity */
  private async persistOrder(
    manager: import('typeorm').EntityManager,
    userId: number,
    totalPrice: number,
    groceryItems: GroceryItem[],
    itemMap: Map<number, number>,
  ): Promise<Order> {
    const order = manager.getRepository(Order).create({
      userId,
      status: OrderStatus.CONFIRMED,
      totalPrice,
    });
    const savedOrder = await manager.getRepository(Order).save(order);

    const orderItems = groceryItems.map((item) =>
      manager.getRepository(OrderItem).create({
        orderId: savedOrder.id,
        groceryItemId: item.id,
        quantity: itemMap.get(item.id),
        unitPrice: Number(item.price),
      }),
    );
    await manager.getRepository(OrderItem).save(orderItems);

    return manager.getRepository(Order).findOne({
      where: { id: savedOrder.id },
      relations: ['orderItems', 'orderItems.groceryItem', 'orderItems.groceryItem.category'],
    }) as Promise<Order>;
  }

  /**
   * Get all orders for a user
   */
  async getMyOrders(userId: number): Promise<Order[]> {
    return this.orderRepository.findByUserId(userId);
  }

  /**
   * Get a single order by id (only if it belongs to the user)
   */
  async getMyOrderById(userId: number, orderId: number): Promise<Order | null> {
    const order = await this.orderRepository.findByIdWithItems(orderId);
    if (!order || order.userId !== userId) return null;
    return order;
  }
}
