'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Info } from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError } from '@/lib/api-client';
import {
  useCreateCustomer,
  useCustomer,
  useUpdateCustomer,
  type CustomerUpsertPayload,
} from '@/hooks/use-customers';
import {
  CUSTOMER_TYPES,
  customerFormSchema,
  isStandardPakistaniPhone,
  type CustomerFormValues,
} from '@/lib/validations/customers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSheet } from '@/components/common/form-dialog';
import { ConfirmDialog } from '@/components/common/confirm-dialog';

interface CustomerFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: number | null;
}

export function CustomerFormSheet({
  open,
  onOpenChange,
  customerId,
}: CustomerFormSheetProps) {
  const isEdit = customerId !== null;
  const detailQuery = useCustomer(open && isEdit ? customerId : null);
  const createMutation = useCreateCustomer();
  const updateMutation = useUpdateCustomer();

  const [downgradePendingPayload, setDowngradePendingPayload] =
    React.useState<CustomerUpsertPayload | null>(null);

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      address: '',
      type: 'Retail',
      isActive: true,
      businessName: '',
      taxOrRegistrationNumber: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;

    if (!isEdit) {
      form.reset({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        address: '',
        type: 'Retail',
        isActive: true,
        businessName: '',
        taxOrRegistrationNumber: '',
      });
      return;
    }

    if (detailQuery.data) {
      const c = detailQuery.data;
      form.reset({
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.email ?? '',
        phone: c.phone ?? '',
        address: c.address ?? '',
        type: c.type,
        isActive: c.isActive,
        businessName: c.businessName ?? '',
        taxOrRegistrationNumber: c.taxOrRegistrationNumber ?? '',
      });
    }
  }, [open, isEdit, detailQuery.data, form]);

  const watchedType = form.watch('type');
  const watchedPhone = form.watch('phone') ?? '';
  const watchedEmail = form.watch('email') ?? '';
  const missingContact = !watchedPhone.trim() && !watchedEmail.trim();
  const nonStandardPhone = watchedPhone.trim().length > 0 && !isStandardPakistaniPhone(watchedPhone);

  const buildPayload = (
    values: CustomerFormValues,
    confirmRemoveWholesaleDetails = false,
  ): CustomerUpsertPayload => ({
    firstName: values.firstName,
    lastName: values.lastName,
    email: values.email?.trim() ? values.email.trim() : null,
    phone: values.phone?.trim() ? values.phone.trim() : null,
    address: values.address?.trim() ? values.address.trim() : null,
    type: values.type,
    isActive: values.isActive,
    businessName:
      values.type === 'Wholesale' && values.businessName?.trim()
        ? values.businessName.trim()
        : null,
    taxOrRegistrationNumber:
      values.type === 'Wholesale' && values.taxOrRegistrationNumber?.trim()
        ? values.taxOrRegistrationNumber.trim()
        : null,
    confirmRemoveWholesaleDetails,
  });

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: CustomerFormValues) => {
    const payload = buildPayload(values, false);
    try {
      if (!isEdit) {
        await createMutation.mutateAsync(payload);
        toast.success('Customer created');
        onOpenChange(false);
      } else if (customerId !== null) {
        await updateMutation.mutateAsync({ id: customerId, payload });
        toast.success('Customer updated');
        onOpenChange(false);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'WHOLESALE_DOWNGRADE_CONFIRM_REQUIRED') {
        setDowngradePendingPayload({ ...payload, confirmRemoveWholesaleDetails: true });
        return;
      }
      toast.error(err instanceof Error ? err.message : 'Failed to save customer');
    }
  };

  const handleConfirmDowngrade = async () => {
    if (!downgradePendingPayload || customerId === null) return;
    try {
      await updateMutation.mutateAsync({ id: customerId, payload: downgradePendingPayload });
      toast.success('Customer converted to Retail and wholesale details removed');
      setDowngradePendingPayload(null);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update customer');
    }
  };

  return (
    <>
      <FormSheet
        open={open}
        onOpenChange={onOpenChange}
        title={isEdit ? 'Edit Customer' : 'New Customer'}
        description={
          isEdit
            ? 'Update customer profile or wholesale business details.'
            : 'Register a Retail homeowner or Wholesale commercial customer.'
        }
      >
        {isEdit && detailQuery.isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading customer...</p>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cust-firstName">First Name</Label>
                <Input id="cust-firstName" {...form.register('firstName')} />
                {form.formState.errors.firstName && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.firstName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cust-lastName">Last Name</Label>
                <Input id="cust-lastName" {...form.register('lastName')} />
                {form.formState.errors.lastName && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.lastName.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cust-type">Customer Type</Label>
              <select
                id="cust-type"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register('type')}
              >
                {CUSTOMER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {watchedType === 'Wholesale' && (
              <div className="space-y-3 rounded-md border bg-muted/30 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Wholesale Business Details
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="businessName">Business Name</Label>
                  <Input
                    id="businessName"
                    placeholder="e.g., Al-Noor Clinic / Lahore Builders"
                    {...form.register('businessName')}
                  />
                  {form.formState.errors.businessName && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.businessName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="taxOrRegistrationNumber">
                    Tax / NTN / Registration No. (Optional)
                  </Label>
                  <Input
                    id="taxOrRegistrationNumber"
                    placeholder="e.g., NTN-1234567-8"
                    {...form.register('taxOrRegistrationNumber')}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cust-phone">Phone (Recommended)</Label>
                <Input
                  id="cust-phone"
                  placeholder="0300-1234567"
                  {...form.register('phone')}
                />
                {nonStandardPhone && (
                  <p className="flex items-center gap-1 text-xs text-status-warning">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    Tip: Pakistani format e.g. 0300-1234567 or +92-300-1234567
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cust-email">Email (Optional)</Label>
                <Input
                  id="cust-email"
                  type="email"
                  placeholder="customer@example.com"
                  {...form.register('email')}
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
                )}
              </div>
            </div>

            {missingContact && (
              <div className="flex items-center gap-2 rounded-md border border-status-warning/30 bg-status-warning-bg px-3 py-2 text-xs text-status-warning">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Recommended: enter at least a phone number or email for follow-ups.</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cust-address">Address (Optional)</Label>
              <Input id="cust-address" {...form.register('address')} />
            </div>

            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                {...form.register('isActive')}
              />
              Active Customer
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Customer'}
              </Button>
            </div>
          </form>
        )}
      </FormSheet>

      <ConfirmDialog
        open={downgradePendingPayload !== null}
        onOpenChange={(next) => {
          if (!next) setDowngradePendingPayload(null);
        }}
        title="Convert Wholesale Customer to Retail?"
        description="This customer currently has Wholesale business details saved. Converting to Retail will permanently remove their Business Name and Tax/Registration Number."
        confirmLabel="Remove Wholesale Details & Convert"
        loading={updateMutation.isPending}
        onConfirm={handleConfirmDowngrade}
      />
    </>
  );
}
