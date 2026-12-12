'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useResetEmployeePassword } from '@/hooks/use-employees';
import {
  resetPasswordFormSchema,
  type ResetPasswordFormValues,
} from '@/lib/validations/employees';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormDialog } from '@/components/common/form-dialog';

interface ResetPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: { employeeId: number; fullName: string; username: string | null } | null;
}

export function ResetPasswordDialog({
  open,
  onOpenChange,
  employee,
}: ResetPasswordDialogProps) {
  const mutation = useResetEmployeePassword();
  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  React.useEffect(() => {
    if (open) {
      form.reset({ newPassword: '', confirmPassword: '' });
    }
  }, [open, form]);

  const onSubmit = async (values: ResetPasswordFormValues) => {
    if (!employee) return;
    try {
      await mutation.mutateAsync({
        id: employee.employeeId,
        newPassword: values.newPassword,
      });
      toast.success(`Password reset for ${employee.fullName}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reset password');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Reset Employee Password"
      description={
        employee
          ? `Set a new password for ${employee.fullName} (@${employee.username ?? 'user'}).`
          : undefined
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="reset-new-password">New Password</Label>
          <Input id="reset-new-password" type="password" {...form.register('newPassword')} />
          {form.formState.errors.newPassword && (
            <p className="text-xs text-destructive">{form.formState.errors.newPassword.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reset-confirm-password">Confirm Password</Label>
          <Input
            id="reset-confirm-password"
            type="password"
            {...form.register('confirmPassword')}
          />
          {form.formState.errors.confirmPassword && (
            <p className="text-xs text-destructive">
              {form.formState.errors.confirmPassword.message}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Updating...' : 'Reset Password'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
