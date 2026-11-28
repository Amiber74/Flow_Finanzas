import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ACCOUNT_REPOSITORY,
  IAccountRepository,
} from '../accounts/interfaces/account-repository.interface';
import { Currency } from '../common/domain/finance.types';
import { roundMoney } from '../common/domain/money-date.utils';
import {
  CreateRecurringExpenseDto,
  RecurringExpenseResponseDto,
  UpdateRecurringExpenseDto,
} from './dto/recurring-expense.dto';
import {
  IRecurringExpenseRepository,
  RECURRING_EXPENSE_REPOSITORY,
} from './interfaces/recurring-expense-repository.interface';

@Injectable()
export class RecurringExpensesService {
  constructor(
    @Inject(RECURRING_EXPENSE_REPOSITORY)
    private readonly repo: IRecurringExpenseRepository,
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
  ) {}

  private async validateDefaultAccount(
    accountId: string | null | undefined,
    currency: Currency,
  ): Promise<string | null> {
    if (!accountId) {
      return null;
    }
    const account = await this.accountRepo.findById(accountId);
    if (!account || !account.isActive) {
      throw new NotFoundException(
        `Cuenta por defecto "${accountId}" no encontrada o inactiva.`,
      );
    }
    if (account.currency !== currency) {
      throw new BadRequestException(
        `La cuenta "${account.name}" (${account.currency}) no coincide con la moneda del gasto fijo (${currency}).`,
      );
    }
    return account.id;
  }

  async findAll(includeInactive = false): Promise<RecurringExpenseResponseDto[]> {
    return this.repo.findAll(!includeInactive);
  }

  async create(
    dto: CreateRecurringExpenseDto,
  ): Promise<RecurringExpenseResponseDto> {
    const defaultAccountId = await this.validateDefaultAccount(
      dto.defaultAccountId,
      dto.currency,
    );
    return this.repo.create({
      description: dto.description.trim(),
      category: dto.category.trim(),
      currency: dto.currency,
      estimatedAmount: roundMoney(dto.estimatedAmount),
      dueDay: dto.dueDay,
      defaultAccountId,
      isActive: true,
    });
  }

  async update(
    id: string,
    dto: UpdateRecurringExpenseDto,
  ): Promise<RecurringExpenseResponseDto> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Gasto fijo "${id}" no encontrado.`);
    }
    const nextCurrency = dto.currency ?? existing.currency;
    const nextAccountId =
      dto.defaultAccountId !== undefined
        ? await this.validateDefaultAccount(dto.defaultAccountId, nextCurrency)
        : existing.defaultAccountId;

    if (nextAccountId && dto.currency && dto.currency !== existing.currency) {
      await this.validateDefaultAccount(nextAccountId, nextCurrency);
    }

    const updated = await this.repo.update(id, {
      ...(dto.description !== undefined
        ? { description: dto.description.trim() }
        : {}),
      ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
      ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
      ...(dto.estimatedAmount !== undefined
        ? { estimatedAmount: roundMoney(dto.estimatedAmount) }
        : {}),
      ...(dto.dueDay !== undefined ? { dueDay: dto.dueDay } : {}),
      ...(dto.defaultAccountId !== undefined
        ? { defaultAccountId: nextAccountId }
        : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    });
    return updated!;
  }

  async archive(id: string): Promise<RecurringExpenseResponseDto> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Gasto fijo "${id}" no encontrado.`);
    }
    const updated = await this.repo.update(id, { isActive: false });
    return updated!;
  }
}
