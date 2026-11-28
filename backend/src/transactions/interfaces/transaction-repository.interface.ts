import {
  Currency,
  TransactionEntity,
  TransactionType,
} from '../../common/domain/finance.types';

export const TRANSACTION_REPOSITORY = Symbol('TRANSACTION_REPOSITORY');

export interface TransactionFilter {
  payCycleId?: string;
  currency?: Currency;
  type?: TransactionType;
  accountId?: string;
  limit?: number;
}

export interface ITransactionRepository {
  findAll(filter?: TransactionFilter): Promise<TransactionEntity[]>;
  findById(id: string): Promise<TransactionEntity | null>;
  create(
    data: Omit<TransactionEntity, 'id' | 'createdAt'>,
  ): Promise<TransactionEntity>;
  createMany(
    items: Array<Omit<TransactionEntity, 'id' | 'createdAt'>>,
  ): Promise<TransactionEntity[]>;
  deleteById(id: string): Promise<TransactionEntity | null>;
}
