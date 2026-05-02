import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminCategoryController } from './admin-category.controller';
import { AdminCategoryService } from './admin-category.service';
import { Category } from '../../entities/category.entity';
import { CategoryRepository } from '../../repositories';

@Module({
  imports: [TypeOrmModule.forFeature([Category])],
  controllers: [AdminCategoryController],
  providers: [AdminCategoryService, CategoryRepository],
  exports: [CategoryRepository],
})
export class AdminCategoryModule {}
