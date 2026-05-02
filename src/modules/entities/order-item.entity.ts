import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { Order } from './order.entity';
import { GroceryItem } from './grocery-item.entity';

@Entity('order_items')
@Unique('UQ_ORDER_ITEM', ['orderId', 'groceryItemId'])
export class OrderItem {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Index('IDX_ORDER_ITEMS_ORDER_ID')
  @Column({ name: 'order_id', type: 'int' })
  orderId: number;

  @Column({ name: 'grocery_item_id', type: 'int' })
  groceryItemId: number;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ name: 'unit_price', type: 'decimal', precision: 10, scale: 2 })
  unitPrice: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Order, (order) => order.orderItems, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @ManyToOne(() => GroceryItem, (item) => item.orderItems)
  @JoinColumn({ name: 'grocery_item_id' })
  groceryItem: GroceryItem;
}
