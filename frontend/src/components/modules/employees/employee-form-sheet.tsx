'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  useCreateEmployee,
  useEmployee,
  useUpdateEmployee,
} from '@/hooks/use-employees';
import {
  employeeFormSchema,
  splitMultilineList,
  type EmployeeFormValues,
} from '@/lib/validations/employees';
import type { RoleRecord } from '@/types/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSheet } from '@/components/common/form-dialog';
import { ImageUploadField } from '@/components/common/image-upload-field';

interface EmployeeFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: number | null;
  roles: RoleRecord[];
}

export function EmployeeFormSheet({
  open,
  onOpenChange,
  employeeId,
  roles,
}: EmployeeFormSheetProps) {
  const isEdit = employeeId !== null;
  const detailQuery = useEmployee(open && isEdit ? employeeId : null);
  const createMutation = useCreateEmployee();
  const updateMutation = useUpdateEmployee();

  const todayStr = new Date().toISOString().slice(0, 10);
  const defaultRoleId = roles[0]?.roleId ?? 1;

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: {
      mode: isEdit ? 'edit' : 'create',
      hadLoginAccount: false,
      roleId: defaultRoleId,
      firstName: '',
      lastName: '',
      email: '',
      hireDate: todayStr,
      salary: 0,
      isActive: true,
      type: 'Login',
      username: '',
      password: '',
      phonesText: '',
      addressesText: '',
      imageUrl: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;

    if (!isEdit) {
      form.reset({
        mode: 'create',
        hadLoginAccount: false,
        roleId: defaultRoleId,
        firstName: '',
        lastName: '',
        email: '',
        hireDate: todayStr,
        salary: 0,
        isActive: true,
        type: 'Login',
        username: '',
        password: '',
        phonesText: '',
        addressesText: '',
        imageUrl: '',
      });
      return;
    }

    if (detailQuery.data) {
      const emp = detailQuery.data;
      form.reset({
        mode: 'edit',
        hadLoginAccount: Boolean(emp.username),
        roleId: emp.roleId,
        firstName: emp.firstName,
        lastName: emp.lastName,
        email: emp.email ?? '',
        hireDate: emp.hireDate,
        salary: emp.salary,
        isActive: emp.isActive,
        type: emp.type,
        username: emp.username ?? '',
        password: '',
        phonesText: emp.phones.map((p) => p.phoneNumber).join('\n'),
        addressesText: emp.addresses.map((a) => a.address).join('\n'),
        imageUrl: emp.imageUrl ?? '',
      });
    }
  }, [open, isEdit, detailQuery.data, defaultRoleId, form, todayStr]);

  const watchedType = form.watch('type');
  const hadLoginAccount = form.watch('hadLoginAccount');
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: EmployeeFormValues) => {
    const phones = splitMultilineList(values.phonesText);
    const addresses = splitMultilineList(values.addressesText);
    const cleanImageUrl = values.imageUrl?.trim() ? values.imageUrl.trim() : null;

    try {
      if (!isEdit) {
        await createMutation.mutateAsync({
          roleId: values.roleId,
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email?.trim() ? values.email.trim() : null,
          hireDate: values.hireDate,
          salary: values.salary,
          isActive: values.isActive,
          type: values.type,
          username: values.type === 'Login' ? values.username?.trim() : undefined,
          password: values.type === 'Login' ? values.password : undefined,
          phones,
          addresses,
          imageUrl: cleanImageUrl,
        });
        toast.success('Employee created');
      } else if (employeeId !== null) {
        await updateMutation.mutateAsync({
          id: employeeId,
          payload: {
            roleId: values.roleId,
            firstName: values.firstName,
            lastName: values.lastName,
            email: values.email?.trim() ? values.email.trim() : null,
            hireDate: values.hireDate,
            salary: values.salary,
            isActive: values.isActive,
            type: values.type,
            username: values.type === 'Login' ? values.username?.trim() : undefined,
            password:
              values.type === 'Login' && values.password ? values.password : undefined,
            phones,
            addresses,
            imageUrl: cleanImageUrl,
          },
        });
        toast.success('Employee updated');
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save employee');
    }
  };

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Edit Employee' : 'New Employee'}
      description={
        isEdit
          ? 'Update staff details, role, contact info, or login access.'
          : 'Add a permanent or seasonal staff member.'
      }
    >
      {isEdit && detailQuery.isLoading ? (
        <p className="py-6 text-sm text-muted-foreground">Loading employee details...</p>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <ImageUploadField
            id="emp-avatar"
            label="Profile Picture (Optional)"
            value={form.watch('imageUrl') ?? ''}
            onChange={(url) => form.setValue('imageUrl', url, { shouldDirty: true })}
            placeholder="/api/v1/media/assets/... or https://..."
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="firstName">First Name</Label>
              <Input id="firstName" {...form.register('firstName')} />
              {form.formState.errors.firstName && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.firstName.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last Name</Label>
              <Input id="lastName" {...form.register('lastName')} />
              {form.formState.errors.lastName && (
                <p className="text-xs text-destructive">{form.formState.errors.lastName.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="roleId">Role</Label>
              <select
                id="roleId"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register('roleId', { valueAsNumber: true })}
              >
                {roles.map((r) => (
                  <option key={r.roleId} value={r.roleId}>
                    {r.roleName}
                  </option>
                ))}
              </select>
              {form.formState.errors.roleId && (
                <p className="text-xs text-destructive">{form.formState.errors.roleId.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="type">Account Type</Label>
              <select
                id="type"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register('type')}
              >
                <option value="Login">Login (App Access)</option>
                <option value="NonLogin">NonLogin (Field / Helper Only)</option>
              </select>
            </div>
          </div>

          {watchedType === 'Login' && (
            <div className="space-y-3 rounded-md border bg-muted/30 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Login Credentials
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="emp-username">Username</Label>
                  <Input id="emp-username" {...form.register('username')} />
                  {form.formState.errors.username && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.username.message}
                    </p>
                  )}
                </div>

                {(!isEdit || !hadLoginAccount) && (
                  <div className="space-y-1.5">
                    <Label htmlFor="emp-password">Initial Password</Label>
                    <Input id="emp-password" type="password" {...form.register('password')} />
                    {form.formState.errors.password && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.password.message}
                      </p>
                    )}
                  </div>
                )}
              </div>
              {isEdit && hadLoginAccount && (
                <p className="text-xs text-muted-foreground">
                  Use &ldquo;Reset Password&rdquo; from the table actions to change this user&apos;s
                  password.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email (Optional)</Label>
              <Input id="email" type="email" {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hireDate">Hire Date</Label>
              <Input id="hireDate" type="date" {...form.register('hireDate')} />
              {form.formState.errors.hireDate && (
                <p className="text-xs text-destructive">{form.formState.errors.hireDate.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="salary">Monthly Salary (PKR)</Label>
              <Input id="salary" type="number" min={0} step="0.01" {...form.register('salary')} />
              {form.formState.errors.salary && (
                <p className="text-xs text-destructive">{form.formState.errors.salary.message}</p>
              )}
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input accent-primary"
                  {...form.register('isActive')}
                />
                Active Employee
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phonesText">Phone Numbers (one per line or comma-separated)</Label>
            <textarea
              id="phonesText"
              rows={2}
              placeholder="+92-300-1234567"
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...form.register('phonesText')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="addressesText">Addresses (one per line)</Label>
            <textarea
              id="addressesText"
              rows={2}
              placeholder="House / Street / Area"
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...form.register('addressesText')}
            />
          </div>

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
              {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Employee'}
            </Button>
          </div>
        </form>
      )}
    </FormSheet>
  );
}
