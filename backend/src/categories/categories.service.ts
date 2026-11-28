import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CategoryScope } from '../common/domain/finance.types';
import {
  CategoryResponseDto,
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/category.dto';
import {
  CATEGORY_REPOSITORY,
  ICategoryRepository,
} from './interfaces/category-repository.interface';

@Injectable()
export class CategoriesService {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly repo: ICategoryRepository,
  ) {}

  async findAll(
    scope?: CategoryScope,
    includeArchived = false,
  ): Promise<CategoryResponseDto[]> {
    let items = await this.repo.findAll(!includeArchived);
    if (scope === CategoryScope.EXPENSE) {
      items = items.filter(
        (c) =>
          c.scope === CategoryScope.EXPENSE || c.scope === CategoryScope.BOTH,
      );
    } else if (scope === CategoryScope.INCOME) {
      items = items.filter(
        (c) =>
          c.scope === CategoryScope.INCOME || c.scope === CategoryScope.BOTH,
      );
    }
    return items.sort((a, b) => {
      if (a.name === 'Otros') return 1;
      if (b.name === 'Otros') return -1;
      return a.name.localeCompare(b.name, 'es');
    });
  }

  async create(dto: CreateCategoryDto): Promise<CategoryResponseDto> {
    const cleanName = dto.name.trim();
    const existing = await this.repo.findAll(true);
    const duplicate = existing.find(
      (c) => c.name.toLowerCase() === cleanName.toLowerCase(),
    );
    if (duplicate) {
      throw new ConflictException(
        `Ya existe una categoría activa con el nombre "${duplicate.name}".`,
      );
    }

    return this.repo.create({
      name: cleanName,
      scope: dto.scope ?? CategoryScope.EXPENSE,
      color: dto.color ?? 'slate',
      isDefault: false,
      isActive: true,
    });
  }

  async update(
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Categoría "${id}" no encontrada.`);
    }

    let nextName: string | undefined;
    if (dto.name !== undefined) {
      nextName = dto.name.trim();
      const allActive = await this.repo.findAll(true);
      const duplicate = allActive.find(
        (c) =>
          c.id !== id && c.name.toLowerCase() === nextName!.toLowerCase(),
      );
      if (duplicate) {
        throw new ConflictException(
          `Ya existe otra categoría activa con el nombre "${duplicate.name}".`,
        );
      }
    }

    const updated = await this.repo.update(id, {
      ...(nextName !== undefined ? { name: nextName } : {}),
      ...(dto.scope !== undefined ? { scope: dto.scope } : {}),
      ...(dto.color !== undefined ? { color: dto.color } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    });
    return updated!;
  }

  async archive(id: string): Promise<CategoryResponseDto> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Categoría "${id}" no encontrada.`);
    }
    const updated = await this.repo.update(id, { isActive: false });
    return updated!;
  }
}
