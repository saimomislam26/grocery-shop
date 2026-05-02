import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ThrottlerModule } from '@nestjs/throttler';
import { User, Category, GroceryItem, Order, OrderItem } from './modules/entities';
import { AuthModule } from './modules/auth/auth.module';
import { AdminGroceryModule } from './modules/admin/grocery/admin-grocery.module';
import { AdminCategoryModule } from './modules/admin/category/admin-category.module';
import { UserGroceryModule } from './modules/user/grocery/user-grocery.module';
import { AccessTokenGuard, RolesGuard, CustomThrottlerGuard } from './common/guards';
import { RedisCacheModule } from './common/cache';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,   // 1 second
        limit: 3,    // 3 requests per second
      },
      {
        name: 'medium',
        ttl: 10000,  // 10 seconds
        limit: 20,   // 20 requests per 10s
      },
      {
        name: 'long',
        ttl: 60000,  // 1 minute
        limit: 100,  // 100 requests per minute
      },
    ]),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: configService.get<'postgres'>('DB_TYPE'),
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_DATABASE'),
        entities: [User, Category, GroceryItem, Order, OrderItem],
        synchronize: false,
        migrationsRun: false,
      }),
    }),
    RedisCacheModule,
    AuthModule,
    AdminCategoryModule,
    AdminGroceryModule,
    UserGroceryModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Global rate limiter
    {
      provide: APP_GUARD,
      useClass: CustomThrottlerGuard,
    },
    // Global AccessToken guard — all routes require auth unless @Public()
    {
      provide: APP_GUARD,
      useClass: AccessTokenGuard,
    },
    // Global Roles guard — checks @Roles() decorator
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
