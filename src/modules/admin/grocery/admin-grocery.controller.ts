import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AdminGroceryService } from './admin-grocery.service';
import { CreateGroceryItemDto, UpdateGroceryItemDto, UpdateInventoryDto } from './dto';
import { Roles } from '../../../common/decorators';
import { UserRole } from '../../../common/enums';

@Controller('admin/grocery-items')
@Roles(UserRole.ADMIN)
export class AdminGroceryController {
  constructor(private readonly adminGroceryService: AdminGroceryService) {}

  /**
   * POST /admin/grocery-items
   * Add a new grocery item to the system
   */
  @Post()
  create(@Body() dto: CreateGroceryItemDto) {
    return this.adminGroceryService.create(dto);
  }

  /**
   * GET /admin/grocery-items
   * View all existing grocery items (including inventory details)
   */
  @Get()
  findAll() {
    return this.adminGroceryService.findAll();
  }

  /**
   * GET /admin/grocery-items/:id
   * View a single grocery item by ID
   */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.adminGroceryService.findOne(id);
  }

  /**
   * PATCH /admin/grocery-items/:id
   * Update details (name, price, category) of a grocery item
   */
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateGroceryItemDto,
  ) {
    return this.adminGroceryService.update(id, dto);
  }

  /**
   * DELETE /admin/grocery-items/:id
   * Remove (soft-delete) a grocery item from the system
   */
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.adminGroceryService.remove(id);
  }

  /**
   * PATCH /admin/grocery-items/:id/inventory
   * Manage inventory levels of a grocery item
   */
  @Patch(':id/inventory')
  updateInventory(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInventoryDto,
  ) {
    return this.adminGroceryService.updateInventory(id, dto);
  }
}
