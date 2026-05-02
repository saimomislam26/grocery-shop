import 'dotenv/config';
import { DataSource } from 'typeorm';
import { Category } from '../../../modules/entities/category.entity';
import { GroceryItem } from '../../../modules/entities/grocery-item.entity';
import { OrderItem } from '../../../modules/entities/order-item.entity';
import { Order } from '../../../modules/entities/order.entity';
import { User } from '../../../modules/entities/user.entity';

const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number.parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [User, Category, GroceryItem, Order, OrderItem],
  synchronize: false,
});

async function seedCategories() {
  await AppDataSource.initialize();
  console.log('Seeding categories...\n');

  const categoryRepo = AppDataSource.getRepository(Category);

  const categoriesData = [
    { name: 'Fruits', description: 'Fresh fruits and berries' },
    { name: 'Vegetables', description: 'Fresh vegetables and greens' },
    { name: 'Dairy', description: 'Milk, cheese, eggs and dairy products' },
    { name: 'Bakery', description: 'Bread, cakes and baked goods' },
    { name: 'Meat', description: 'Fresh meat, poultry and seafood' },
    { name: 'Grains', description: 'Rice, wheat, oats and cereals' },
    { name: 'Cooking', description: 'Oils, spices and cooking essentials' },
    { name: 'Beverages', description: 'Juices, tea, coffee and drinks' },
    { name: 'Snacks', description: 'Chips, nuts and packaged snacks' },
    { name: 'Frozen', description: 'Frozen foods and ice cream' },
  ];

  const countBefore = await categoryRepo.count();

  await categoryRepo
    .createQueryBuilder()
    .insert()
    .into(Category)
    .values(categoriesData)
    .orIgnore()
    .execute();

  const countAfter = await categoryRepo.count();
  console.log(`Inserted ${countAfter - countBefore} new categories (skipped ${categoriesData.length - (countAfter - countBefore)} existing)`);
  console.log(`Total categories in DB: ${countAfter}`);

  console.log('Category seeding complete!');
  await AppDataSource.destroy();
}

seedCategories().catch((error) => {
  console.error('Category seeding failed:', error);
  process.exit(1);
});
