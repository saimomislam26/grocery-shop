import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class CreateCategoriesAndUpdateGroceryItems1714560005000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create categories table
    await queryRunner.createTable(
      new Table({
        name: 'categories',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'name',
            type: 'varchar',
            length: '100',
            isUnique: true,
          },
          {
            name: 'description',
            type: 'varchar',
            length: '255',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updated_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    // 2. Migrate existing category strings into the categories table
    await queryRunner.query(`
      INSERT INTO categories (name)
      SELECT DISTINCT category FROM grocery_items
      WHERE category IS NOT NULL AND category != ''
      ON CONFLICT (name) DO NOTHING
    `);

    // 3. Add category_id column to grocery_items
    await queryRunner.query(`
      ALTER TABLE grocery_items ADD COLUMN category_id int
    `);

    // 4. Populate category_id from existing category strings
    await queryRunner.query(`
      UPDATE grocery_items
      SET category_id = c.id
      FROM categories c
      WHERE grocery_items.category = c.name
    `);

    // 5. Make category_id NOT NULL
    await queryRunner.query(`
      ALTER TABLE grocery_items ALTER COLUMN category_id SET NOT NULL
    `);

    // 6. Drop the old category varchar column
    await queryRunner.query(`
      ALTER TABLE grocery_items DROP COLUMN category
    `);

    // 7. Add index on category_id
    await queryRunner.createIndex(
      'grocery_items',
      new TableIndex({
        name: 'IDX_GROCERY_ITEMS_CATEGORY_ID',
        columnNames: ['category_id'],
      }),
    );

    // 8. Add FK: grocery_items.category_id → categories.id
    await queryRunner.createForeignKey(
      'grocery_items',
      new TableForeignKey({
        name: 'FK_GROCERY_ITEMS_CATEGORY',
        columnNames: ['category_id'],
        referencedTableName: 'categories',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // 1. Drop FK
    await queryRunner.dropForeignKey('grocery_items', 'FK_GROCERY_ITEMS_CATEGORY');

    // 2. Drop index
    await queryRunner.dropIndex('grocery_items', 'IDX_GROCERY_ITEMS_CATEGORY_ID');

    // 3. Re-add the old category varchar column
    await queryRunner.query(`
      ALTER TABLE grocery_items ADD COLUMN category varchar(100)
    `);

    // 4. Populate category from categories table
    await queryRunner.query(`
      UPDATE grocery_items
      SET category = c.name
      FROM categories c
      WHERE grocery_items.category_id = c.id
    `);

    // 5. Drop category_id column
    await queryRunner.query(`
      ALTER TABLE grocery_items DROP COLUMN category_id
    `);

    // 6. Drop categories table
    await queryRunner.dropTable('categories');
  }
}
