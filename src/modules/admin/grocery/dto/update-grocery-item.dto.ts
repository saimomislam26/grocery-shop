import { IsString, IsNumber, IsPositive, IsInt, MaxLength, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateGroceryItemDto {
  @IsString()
  @IsOptional()
  @MaxLength(200)
  name?: string;

  @IsInt()
  @IsPositive()
  @IsOptional()
  @Type(() => Number)
  categoryId?: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @IsOptional()
  @Type(() => Number)
  price?: number;
}
