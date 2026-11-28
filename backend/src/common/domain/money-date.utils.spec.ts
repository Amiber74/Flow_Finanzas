import {
  addMonthsToPeriod,
  computeDueDateForPeriod,
  computeFirstBillingPeriod,
  computeInstallmentAmountForNumber,
  diffMonths,
  roundMoney,
} from './money-date.utils';

describe('money-date.utils', () => {
  it('calculates billing period accurately around card closing day', () => {
    expect(computeFirstBillingPeriod('2026-11-23', 24)).toBe('2026-11');
    expect(computeFirstBillingPeriod('2026-11-24', 24)).toBe('2026-11');
    expect(computeFirstBillingPeriod('2026-11-25', 24)).toBe('2026-12');
    expect(computeFirstBillingPeriod('2026-12-25', 24)).toBe('2027-01');
  });

  it('clamps closing day and due day in shorter months such as February', () => {
    expect(computeFirstBillingPeriod('2026-02-28', 31)).toBe('2026-02');
    expect(computeDueDateForPeriod('2027-02', 31)).toBe('2027-02-28');
    expect(computeDueDateForPeriod('2028-02', 31)).toBe('2028-02-29');
  });

  it('respects manual billing period override when provided', () => {
    expect(computeFirstBillingPeriod('2026-11-23', 24, '2026-12')).toBe(
      '2026-12',
    );
  });

  it('handles year transitions for installment projection', () => {
    expect(addMonthsToPeriod('2026-10', 3)).toBe('2027-01');
    expect(diffMonths('2026-10', '2027-01') + 1).toBe(4);
    expect(diffMonths('2026-10', '2027-02') + 1).toBe(5);
    expect(diffMonths('2026-10', '2027-03') + 1).toBe(6);
  });

  it('balances centavos on the last installment', () => {
    const c1 = computeInstallmentAmountForNumber(100, 3, 1);
    const c2 = computeInstallmentAmountForNumber(100, 3, 2);
    const c3 = computeInstallmentAmountForNumber(100, 3, 3);
    expect(c1).toBe(33.33);
    expect(c2).toBe(33.33);
    expect(c3).toBe(33.34);
    expect(roundMoney(c1 + c2 + c3)).toBe(100);
  });
});
