import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminGroceryController } from './admin-grocery.controller';
import { AdminGroceryService } from './admin-grocery.service';
import { GroceryItem } from '../../entities/grocery-item.entity';
import { Category } from '../../entities/category.entity';
import { GroceryItemRepository, CategoryRepository } from '../../repositories';

@Module({
  imports: [TypeOrmModule.forFeature([GroceryItem, Category])],
  controllers: [AdminGroceryController],
  providers: [AdminGroceryService, GroceryItemRepository, CategoryRepository],
  exports: [GroceryItemRepository],
})
export class AdminGroceryModule {}
