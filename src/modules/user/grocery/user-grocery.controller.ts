import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  ParseIntPipe,
  NotFoundException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { UserRole } from '../../../common/enums';
import { UserGroceryService } from './user-grocery.service';
import { CreateOrderDto } from './dto';

@Controller('user')
@Roles(UserRole.USER)
export class UserGroceryController {
  constructor(private readonly userGroceryService: UserGroceryService) {}

  /**
   * GET /user/grocery-items — View all available grocery items
   */
  @Get('grocery-items')
  async getAvailableItems() {
    const items = await this.userGroceryService.getAvailableItems();
    return { message: 'Available grocery items retrieved', data: items };
  }

  /**
   * POST /user/orders — Book multiple grocery items in a single order
   */
  @Post('orders')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ short: { ttl: 60000, limit: 5 } }) // 5 orders per minute per user
  async createOrder(
    @CurrentUser('id') userId: number,
    @Body() dto: CreateOrderDto,
  ) {
    const order = await this.userGroceryService.createOrder(userId, dto);
    return { message: 'Order placed successfully', data: order };
  }

  /**
   * GET /user/orders — View my orders
   */
  @Get('orders')
  async getMyOrders(@CurrentUser('id') userId: number) {
    const orders = await this.userGroceryService.getMyOrders(userId);
    return { message: 'Orders retrieved', data: orders };
  }

  /**
   * GET /user/orders/:id — View a specific order
   */
  @Get('orders/:id')
  async getMyOrderById(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) orderId: number,
  ) {
    const order = await this.userGroceryService.getMyOrderById(userId, orderId);
    if (!order) throw new NotFoundException('Order not found');
    return { message: 'Order retrieved', data: order };
  }
}
