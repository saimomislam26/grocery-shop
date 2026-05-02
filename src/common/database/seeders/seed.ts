import 'dotenv/config';
import { DataSource } from 'typeorm';
import { User } from '../../../modules/entities/user.entity';
import { GroceryItem } from '../../../modules/entities/grocery-item.entity';
import { Order } from '../../../modules/entities/order.entity';
import { OrderItem } from '../../../modules/entities/order-item.entity';
import { Category } from '../../../modules/entities/category.entity';
import { UserRole, OrderStatus } from '../../enums';

const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number.parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [User, GroceryItem, Order, OrderItem, Category],
  synchronize: false,
});

async function seed() {
  await AppDataSource.initialize();
  console.log('Seeding database...\n');

  const userRepo = AppDataSource.getRepository(User);
  const groceryRepo = AppDataSource.getRepository(GroceryItem);
  const orderRepo = AppDataSource.getRepository(Order);
  const orderItemRepo = AppDataSource.getRepository(OrderItem);
  const categoryRepo = AppDataSource.getRepository(Category);

  // ──────────────────────────────────────
  // 0. Seed Categories
  // ──────────────────────────────────────
  const categoriesData = [
    { name: 'Fruits', description: 'Fresh fruits and berries' },
    { name: 'Vegetables', description: 'Fresh vegetables and greens' },
    { name: 'Dairy', description: 'Milk, cheese, eggs and dairy products' },
    { name: 'Bakery', description: 'Bread, cakes and baked goods' },
    { name: 'Meat', description: 'Fresh meat, poultry and seafood' },
    { name: 'Grains', description: 'Rice, wheat, oats and cereals' },
    { name: 'Cooking', description: 'Oils, spices and cooking essentials' },
  ];
  await categoryRepo.createQueryBuilder().insert().into(Category).values(categoriesData).orIgnore().execute();
  const categories = await categoryRepo.find();
  const categoryMap = Object.fromEntries(categories.map(c => [c.name, c.id]));
  console.log(`✅ Seeded ${categories.length} categories`);

  // ──────────────────────────────────────
  // 1. Seed Users
  // ──────────────────────────────────────
  const admin = userRepo.create({
    name: 'Admin User',
    email: 'admin@grocery.com',
    password: 'hashed_admin_password',
    role: UserRole.ADMIN,
  });

  const user1 = userRepo.create({
    name: 'John Doe',
    email: 'john@example.com',
    password: 'hashed_password_1',
    role: UserRole.USER,
  });

  const user2 = userRepo.create({
    name: 'Jane Smith',
    email: 'jane@example.com',
    password: 'hashed_password_2',
    role: UserRole.USER,
  });

  await userRepo.upsert([admin, user1, user2], { conflictPaths: ['email'], skipUpdateIfNoValuesChanged: true });
  const savedUsers = await userRepo.find({ where: [{ email: admin.email }, { email: user1.email }, { email: user2.email }] });
  console.log(`✅ Upserted ${savedUsers.length} users`);

  // ──────────────────────────────────────
  // 2. Seed Grocery Items
  // ──────────────────────────────────────
  const groceryItemsData = [
    { name: 'Organic Bananas', price: 1.99, inventory: 150, categoryId: categoryMap['Fruits'] },
    { name: 'Red Apples (1kg)', price: 3.49, inventory: 200, categoryId: categoryMap['Fruits'] },
    { name: 'Fresh Milk (1L)', price: 2.29, inventory: 80, categoryId: categoryMap['Dairy'] },
    { name: 'Cheddar Cheese (500g)', price: 5.99, inventory: 60, categoryId: categoryMap['Dairy'] },
    { name: 'Whole Wheat Bread', price: 2.49, inventory: 100, categoryId: categoryMap['Bakery'] },
    { name: 'Brown Eggs (12 pack)', price: 4.99, inventory: 120, categoryId: categoryMap['Dairy'] },
    { name: 'Chicken Breast (1kg)', price: 8.99, inventory: 50, categoryId: categoryMap['Meat'] },
    { name: 'Basmati Rice (5kg)', price: 12.99, inventory: 75, categoryId: categoryMap['Grains'] },
    { name: 'Olive Oil (500ml)', price: 7.49, inventory: 90, categoryId: categoryMap['Cooking'] },
    { name: 'Tomatoes (1kg)', price: 2.99, inventory: 180, categoryId: categoryMap['Vegetables'] },
  ];
  await groceryRepo.createQueryBuilder().insert().into(GroceryItem).values(groceryItemsData).orIgnore().execute();
  const savedItems = await groceryRepo.find({ where: groceryItemsData.map(i => ({ name: i.name })) });
  console.log(`✅ Upserted ${savedItems.length} grocery items`);

  // ──────────────────────────────────────
  // 3. Seed Orders
  // ──────────────────────────────────────
  const order1 = orderRepo.create({
    userId: savedUsers[1].id, // John
    status: OrderStatus.CONFIRMED,
    totalPrice: 9.77,
  });

  const order2 = orderRepo.create({
    userId: savedUsers[2].id, // Jane
    status: OrderStatus.PENDING,
    totalPrice: 21.47,
  });

  const savedOrders = await orderRepo.save([order1, order2]);
  console.log(`✅ Inserted ${savedOrders.length} orders`);

  // ──────────────────────────────────────
  // 4. Seed Order Items
  // ──────────────────────────────────────
  const orderItems = orderItemRepo.create([
    // Order 1: John bought bananas + milk
    {
      orderId: savedOrders[0].id,
      groceryItemId: savedItems[0].id, // Bananas
      quantity: 2,
      unitPrice: 1.99,
    },
    {
      orderId: savedOrders[0].id,
      groceryItemId: savedItems[2].id, // Milk
      quantity: 1,
      unitPrice: 2.29,
    },
    // Order 2: Jane bought rice + olive oil + chicken
    {
      orderId: savedOrders[1].id,
      groceryItemId: savedItems[7].id, // Rice
      quantity: 1,
      unitPrice: 12.99,
    },
    {
      orderId: savedOrders[1].id,
      groceryItemId: savedItems[8].id, // Olive Oil
      quantity: 1,
      unitPrice: 7.49,
    },
  ]);

  const savedOrderItems = await orderItemRepo.save(orderItems);
  console.log(`Inserted ${savedOrderItems.length} order items`);

  console.log('Seeding complete!');
  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
