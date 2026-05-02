import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
  TableUnique,
} from 'typeorm';

export class CreateOrderItemsTable1714560004000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'order_items',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'order_id',
            type: 'int',
          },
          {
            name: 'grocery_item_id',
            type: 'int',
          },
          {
            name: 'quantity',
            type: 'int',
          },
          {
            name: 'unit_price',
            type: 'decimal',
            precision: 10,
            scale: 2,
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    // Unique constraint: prevent duplicate item in same order
    await queryRunner.createUniqueConstraint(
      'order_items',
      new TableUnique({
        name: 'UQ_ORDER_ITEM',
        columnNames: ['order_id', 'grocery_item_id'],
      }),
    );

    // Index on order_id — high cardinality, used to fetch items per order
    await queryRunner.createIndex(
      'order_items',
      new TableIndex({
        name: 'IDX_ORDER_ITEMS_ORDER_ID',
        columnNames: ['order_id'],
      }),
    );

    // FK: order_items.order_id → orders.id
    await queryRunner.createForeignKey(
      'order_items',
      new TableForeignKey({
        name: 'FK_ORDER_ITEMS_ORDER',
        columnNames: ['order_id'],
        referencedTableName: 'orders',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // FK: order_items.grocery_item_id → grocery_items.id
    await queryRunner.createForeignKey(
      'order_items',
      new TableForeignKey({
        name: 'FK_ORDER_ITEMS_GROCERY_ITEM',
        columnNames: ['grocery_item_id'],
        referencedTableName: 'grocery_items',
        referencedColumnNames: ['id'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey('order_items', 'FK_ORDER_ITEMS_GROCERY_ITEM');
    await queryRunner.dropForeignKey('order_items', 'FK_ORDER_ITEMS_ORDER');
    await queryRunner.dropIndex('order_items', 'IDX_ORDER_ITEMS_ORDER_ID');
    await queryRunner.dropUniqueConstraint('order_items', 'UQ_ORDER_ITEM');
    await queryRunner.dropTable('order_items');
  }
}
