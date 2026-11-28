import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { CategoryScope } from '../../common/domain/finance.types';

export const ALLOWED_CATEGORY_COLORS = [
  'teal',
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
  'slate',
] as const;

export class CategoryQueryDto {
  @ApiPropertyOptional({ enum: CategoryScope })
  @IsOptional()
  @IsEnum(CategoryScope)
  scope?: CategoryScope;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsString()
  includeArchived?: string;
}

export class CreateCategoryDto {
  @ApiProperty({ example: 'Mascotas' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name!: string;

  @ApiPropertyOptional({ enum: CategoryScope, default: CategoryScope.EXPENSE })
  @IsOptional()
  @IsEnum(CategoryScope)
  scope?: CategoryScope;

  @ApiPropertyOptional({
    enum: ALLOWED_CATEGORY_COLORS,
    default: 'slate',
  })
  @IsOptional()
  @IsIn(ALLOWED_CATEGORY_COLORS)
  color?: string;
}

export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: 'Veterinaria y Mascotas' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name?: string;

  @ApiPropertyOptional({ enum: CategoryScope })
  @IsOptional()
  @IsEnum(CategoryScope)
  scope?: CategoryScope;

  @ApiPropertyOptional({ enum: ALLOWED_CATEGORY_COLORS })
  @IsOptional()
  @IsIn(ALLOWED_CATEGORY_COLORS)
  color?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CategoryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: CategoryScope })
  scope!: CategoryScope;

  @ApiProperty()
  color!: string;

  @ApiProperty()
  isDefault!: boolean;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
