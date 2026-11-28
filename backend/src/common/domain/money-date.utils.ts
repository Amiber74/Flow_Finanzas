export interface PeriodParts {
  year: number;
  month: number;
}

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

const PERIOD_REGEX = /^(\d{4})-(0[1-9]|1[0-2])$/;
const ISO_DATE_REGEX = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error(`Monto numérico inválido: ${value}`);
  }
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function isValidPeriod(period: string): boolean {
  return PERIOD_REGEX.test(period);
}

export function parsePeriodParts(period: string): PeriodParts {
  const match = PERIOD_REGEX.exec(period);
  if (!match) {
    throw new Error(`Período inválido "${period}". Se esperaba formato YYYY-MM.`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
  };
}

export function formatPeriod(year: number, month: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseDateParts(isoDate: string): DateParts {
  const match = ISO_DATE_REGEX.exec(isoDate);
  if (!match) {
    throw new Error(
      `Fecha inválida "${isoDate}". Se esperaba formato YYYY-MM-DD.`,
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const maxDay = daysInMonth(year, month);
  if (day > maxDay) {
    throw new Error(
      `Fecha calendario inexistente "${isoDate}" (máximo ${maxDay} días para el mes).`,
    );
  }
  return { year, month, day };
}

export function addMonthsToPeriod(period: string, offsetMonths: number): string {
  const { year, month } = parsePeriodParts(period);
  const totalMonths = year * 12 + (month - 1) + offsetMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  return formatPeriod(targetYear, targetMonth);
}

export function diffMonths(fromPeriod: string, toPeriod: string): number {
  const a = parsePeriodParts(fromPeriod);
  const b = parsePeriodParts(toPeriod);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

export function computeFirstBillingPeriod(
  purchaseDate: string,
  closingDay: number,
  manualOverride?: string | null,
): string {
  if (manualOverride) {
    parsePeriodParts(manualOverride);
    return manualOverride;
  }
  const { year, month, day } = parseDateParts(purchaseDate);
  const purchasePeriod = formatPeriod(year, month);
  const effectiveClosingDay = Math.min(closingDay, daysInMonth(year, month));
  if (day <= effectiveClosingDay) {
    return purchasePeriod;
  }
  return addMonthsToPeriod(purchasePeriod, 1);
}

export function computeDueDateForPeriod(period: string, dueDay: number): string {
  const { year, month } = parsePeriodParts(period);
  const effectiveDay = Math.min(Math.max(1, dueDay), daysInMonth(year, month));
  return `${formatPeriod(year, month)}-${String(effectiveDay).padStart(2, '0')}`;
}

export function computeInstallmentAmountForNumber(
  totalAmount: number,
  totalInstallments: number,
  installmentNumber: number,
): number {
  if (totalInstallments <= 1) {
    return roundMoney(totalAmount);
  }
  const base = roundMoney(totalAmount / totalInstallments);
  if (installmentNumber < totalInstallments) {
    return base;
  }
  return roundMoney(totalAmount - base * (totalInstallments - 1));
}

export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function currentPeriod(now = new Date()): string {
  return formatPeriod(now.getFullYear(), now.getMonth() + 1);
}

export function daysBetweenIsoDates(fromIso: string, toIso: string): number {
  const a = parseDateParts(fromIso);
  const b = parseDateParts(toIso);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86_400_000);
}
