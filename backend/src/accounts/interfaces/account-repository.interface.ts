import { AccountEntity, Currency } from '../../common/domain/finance.types';

export const ACCOUNT_REPOSITORY = Symbol('ACCOUNT_REPOSITORY');

export interface SweepItemResult {
  accountId: string;
  accountName: string;
  amount: number;
}

export interface IAccountRepository {
  findAll(activeOnly?: boolean): Promise<AccountEntity[]>;
  findById(id: string): Promise<AccountEntity | null>;
  findByIdentifierBlindIndex(blindIndex: string): Promise<AccountEntity | null>;
  create(
    data: Omit<AccountEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<AccountEntity>;
  update(
    id: string,
    patch: Partial<
      Pick<
        AccountEntity,
        'name' | 'type' | 'balance' | 'identifier' | 'identifierBlindIndex' | 'isActive'
      >
    >,
  ): Promise<AccountEntity | null>;
  adjustBalance(
    id: string,
    delta: number,
    requireActive?: boolean,
  ): Promise<AccountEntity>;
  transferBetweenAccounts(
    sourceId: string,
    targetId: string,
    debitAmount: number,
    creditAmount: number,
  ): Promise<{ source: AccountEntity; target: AccountEntity }>;
  sweepOperatingToSavings(
    currency: Currency,
    targetSavingsAccountId: string,
  ): Promise<{ sweptItems: SweepItemResult[]; totalSwept: number }>;
}
