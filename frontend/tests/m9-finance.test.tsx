import { describe, expect, it } from 'vitest';
import {
  expenseFormSchema,
  otherPaymentFormSchema,
} from '@/lib/validations/finance';

describe('M9 Finance Validation Schemas', () => {
  it('validates Expense categories and non-negative amount', () => {
    expect(
      expenseFormSchema.safeParse({
        expenseCategory: 'Rent',
        amount: -10,
        paymentMethod: 'Cash',
      }).success,
    ).toBe(false);

    expect(
      expenseFormSchema.safeParse({
        expenseCategory: 'Salaries',
        amount: 45000,
        paymentMethod: 'BankTransfer',
        description: 'Monthly technician salaries',
      }).success,
    ).toBe(true);
  });

  it('requires positive amount and valid direction for standalone Other payments', () => {
    expect(
      otherPaymentFormSchema.safeParse({
        amount: 0,
        paymentDirection: 'Incoming',
        paymentMethod: 'Cash',
      }).success,
    ).toBe(false);

    expect(
      otherPaymentFormSchema.safeParse({
        amount: 5000,
        paymentDirection: 'Outgoing',
        paymentMethod: 'Card',
      }).success,
    ).toBe(true);
  });
});
