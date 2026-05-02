import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { CategoryRepository } from '../../repositories';
import { CreateCategoryDto, UpdateCategoryDto } from './dto';

@Injectable()
export class AdminCategoryService {
  constructor(private readonly categoryRepo: CategoryRepository) {}

  async create(dto: CreateCategoryDto) {
    const existing = await this.categoryRepo.findByName(dto.name);
    if (existing) {
      throw new ConflictException(`Category "${dto.name}" already exists`);
    }
    return this.categoryRepo.create(dto);
  }

  async findAll() {
    return this.categoryRepo.findAll({ order: { name: 'ASC' } });
  }

  async findOne(id: number) {
    const category = await this.categoryRepo.findById(id);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return category;
  }

  async update(id: number, dto: UpdateCategoryDto) {
    await this.findOne(id);

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided to update');
    }

    if (dto.name) {
      const existing = await this.categoryRepo.findByName(dto.name);
      if (existing && existing.id !== id) {
        throw new ConflictException(`Category "${dto.name}" already exists`);
      }
    }

    return this.categoryRepo.update(id, dto);
  }

  async remove(id: number) {
    await this.findOne(id);
    const deleted = await this.categoryRepo.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return { message: `Category with ID ${id} has been removed` };
  }
}
