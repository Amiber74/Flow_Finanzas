import type {
  AccountType,
  Currency,
  TransactionType,
} from '@/types/finance';

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function formatMoney(amount: number, currency: Currency): string {
  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return currency === 'USD' ? `US$ ${formatted}` : `$ ${formatted}`;
}

export function formatPeriodLabel(period: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (!match) return period;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  return `${MONTH_NAMES[monthIdx]} ${year}`;
}

export function formatPeriodShort(period: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (!match) return period;
  const year = match[1].slice(2);
  const monthIdx = Number(match[2]) - 1;
  return `${MONTH_NAMES[monthIdx].slice(0, 3)} '${year}`;
}

export function formatShortDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function accountTypeLabel(type: AccountType): string {
  const map: Record<AccountType, string> = {
    BANK: 'Banco',
    VIRTUAL_WALLET: 'Billetera Virtual',
    CASH: 'Efectivo',
    SAVINGS: 'Ahorro / Inversión',
  };
  return map[type];
}

export function transactionTypeLabel(type: TransactionType): string {
  const map: Record<TransactionType, string> = {
    PRIMARY_SALARY: 'Sueldo',
    EXTRA_INCOME: 'Ingreso Extra',
    OBLIGATION_PAYMENT: 'Pago Fijo',
    DAILY_EXPENSE: 'Gasto Diario',
    SAVINGS_ALLOCATION: 'Separación Ahorro',
    INTERNAL_TRANSFER: 'Transferencia',
    CURRENCY_EXCHANGE_OUT: 'Cambio Divisa (Salida)',
    CURRENCY_EXCHANGE_IN: 'Cambio Divisa (Entrada)',
    CARD_STATEMENT_PAYMENT: 'Pago Tarjeta',
    CYCLE_SWEEP_TO_SAVINGS: 'Cierre a Ahorro',
  };
  return map[type];
}
