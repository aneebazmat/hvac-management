import { describe, expect, it } from 'vitest';
import { customerFormSchema, isStandardPakistaniPhone } from '@/lib/validations/customers';

describe('M3 Customer Validation & Phone Hints', () => {
  it('requires businessName for Wholesale customers', () => {
    const invalid = customerFormSchema.safeParse({
      firstName: 'Tariq',
      lastName: 'Khan',
      email: '',
      phone: '0300-1234567',
      address: '',
      type: 'Wholesale',
      isActive: true,
      businessName: '',
      taxOrRegistrationNumber: '',
    });
    expect(invalid.success).toBe(false);
  });

  it('allows Retail customer even when phone and email are blank (soft warning only)', () => {
    const valid = customerFormSchema.safeParse({
      firstName: 'Walk-in',
      lastName: 'Customer',
      email: '',
      phone: '',
      address: '',
      type: 'Retail',
      isActive: true,
      businessName: '',
      taxOrRegistrationNumber: '',
    });
    expect(valid.success).toBe(true);
  });

  it('recognizes standard Pakistani phone formats for soft hints', () => {
    expect(isStandardPakistaniPhone('0300-1234567')).toBe(true);
    expect(isStandardPakistaniPhone('+923001234567')).toBe(true);
    expect(isStandardPakistaniPhone('042-35712345')).toBe(true);
    expect(isStandardPakistaniPhone('12345')).toBe(false);
  });
});
