import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import {
  CategoryQueryDto,
  CategoryResponseDto,
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/category.dto';

@ApiTags('categories')
@Controller('api/categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista categorías preconfiguradas y personalizadas (filtrables por scope)',
  })
  @ApiResponse({ status: 200, type: [CategoryResponseDto] })
  findAll(@Query() query: CategoryQueryDto): Promise<CategoryResponseDto[]> {
    return this.service.findAll(
      query.scope,
      query.includeArchived === 'true',
    );
  }

  @Post()
  @ApiOperation({ summary: 'Crea una nueva categoría de gastos o ingresos' })
  @ApiResponse({ status: 201, type: CategoryResponseDto })
  @ApiResponse({ status: 409, description: 'Nombre de categoría duplicado' })
  create(@Body() dto: CreateCategoryDto): Promise<CategoryResponseDto> {
    return this.service.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza una categoría existente' })
  @ApiResponse({ status: 200, type: CategoryResponseDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Archiva lógicamente una categoría' })
  @ApiResponse({ status: 200, type: CategoryResponseDto })
  archive(@Param('id') id: string): Promise<CategoryResponseDto> {
    return this.service.archive(id);
  }
}
