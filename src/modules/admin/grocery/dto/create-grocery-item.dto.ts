import { IsString, IsNotEmpty, IsNumber, IsPositive, Min, MaxLength, IsInt } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateGroceryItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsInt()
  @IsPositive()
  @Type(() => Number)
  categoryId: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Type(() => Number)
  price: number;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  inventory: number;
}
