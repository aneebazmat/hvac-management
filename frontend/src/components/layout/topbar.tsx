'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ChevronRight,
  Globe,
  KeyRound,
  LogOut,
  Menu,
  Settings,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, useChangePassword, useLogout, useUploadMyAvatar } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { resolveMediaUrl } from '@/lib/media';
import { changePasswordSchema, type ChangePasswordFormValues } from '@/lib/validations/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FormDialog } from '@/components/common/form-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeSwitcher } from './theme-switcher';

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  settings: 'Shop Profile',
  catalog: 'Product Catalog',
  'brands-categories': 'Brands & Categories',
  inventory: 'Inventory & Units',
  'service-orders': 'Service Orders',
  employees: 'Employees',
  customers: 'Customers',
  suppliers: 'Suppliers',
  warehouses: 'Warehouses',
  purchases: 'Purchases',
  sales: 'Sales',
  finance: 'Finance',
  reports: 'Reports',
};

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const logoutMutation = useLogout();
  const changePasswordMutation = useChangePassword();
  const avatarMutation = useUploadMyAvatar();
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);

  const [profileOpen, setProfileOpen] = React.useState(false);
  const [passwordOpen, setPasswordOpen] = React.useState(false);

  const avatarSrc = resolveMediaUrl(user?.imageUrl);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type.toLowerCase())) {
      toast.error('Only PNG, JPG, WEBP, or GIF images are supported.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error('Profile picture must be 4 MB or smaller.');
      return;
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      await avatarMutation.mutateAsync({ fileName: file.name, dataUrl });
      toast.success('Profile picture updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload profile picture');
    }
  };

  const segments = pathname.split('/').filter(Boolean);

  const pwForm = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const handleSignOut = async () => {
    try {
      await logoutMutation.mutateAsync();
      toast.success('Signed out');
      router.replace('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign out failed');
    }
  };

  const onSubmitPassword = async (values: ChangePasswordFormValues) => {
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success('Password updated');
      pwForm.reset();
      setPasswordOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change password');
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-card/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/75 sm:px-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
            <Link
              href="/dashboard"
              className="font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Workspace
            </Link>
            {segments.length === 0 || (segments.length === 1 && segments[0] === 'dashboard') ? (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-medium text-foreground">Dashboard</span>
              </>
            ) : (
              segments.map((segment, index) => {
                const href = `/${segments.slice(0, index + 1).join('/')}`;
                const label = SEGMENT_LABELS[segment] ?? segment;
                const isLast = index === segments.length - 1;
                return (
                  <React.Fragment key={href}>
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                    {isLast ? (
                      <span className="font-medium text-foreground">{label}</span>
                    ) : (
                      <Link
                        href={href}
                        className="font-medium text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {label}
                      </Link>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild className="hidden gap-1.5 sm:inline-flex">
            <Link href="/">
              <Globe className="h-4 w-4 text-primary" />
              <span>Website</span>
            </Link>
          </Button>

          <ThemeSwitcher />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-11 gap-2.5 px-2.5">
                {avatarSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarSrc}
                    alt={user ? `${user.firstName} ${user.lastName}` : 'Profile'}
                    className="h-8 w-8 rounded-full border object-cover ring-1 ring-primary/20"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <User className="h-4 w-4" />
                  </div>
                )}
                <span className="hidden text-sm font-medium sm:inline">
                  {user ? `${user.firstName} ${user.lastName}` : 'Account'}
                </span>
                {user && (
                  <Badge variant="secondary" className="hidden md:inline-flex">
                    {user.roleName}
                  </Badge>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="flex items-center gap-3">
                {avatarSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarSrc}
                    alt={user ? `${user.firstName} ${user.lastName}` : 'Profile'}
                    className="h-10 w-10 shrink-0 rounded-full border object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-bold text-primary">
                    {user ? (user.firstName[0] ?? '') + (user.lastName[0] ?? '') : 'U'}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {user ? `${user.firstName} ${user.lastName}` : 'Signed In'}
                  </p>
                  <p className="truncate text-xs font-normal text-muted-foreground">
                    {user?.username ? `@${user.username} · ${user.roleName}` : user?.roleName}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] font-normal text-muted-foreground">
                    Auto-timeout: {user?.idleTimeoutMinutes ?? 15}m idle
                    {user?.sessionExpiresAt
                      ? ` · ends ${new Date(user.sessionExpiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : ''}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
                <User className="h-4 w-4" />
                My Profile
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setPasswordOpen(true)}>
                <KeyRound className="h-4 w-4" />
                Change Password
              </DropdownMenuItem>
              {rbac.canEditShopProfile(user?.roleName) && (
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="h-4 w-4" />
                    Shop Profile
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => void handleSignOut()}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <FormDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        title="My Employee Profile"
        description="Signed-in account details and active shop permissions."
      >
        {user ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3">
              <div className="flex items-center gap-3">
                {avatarSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarSrc}
                    alt={`${user.firstName} ${user.lastName}`}
                    className="h-20 w-20 rounded-full border object-cover ring-2 ring-primary/20"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 font-mono text-lg font-bold text-primary">
                    {(user.firstName[0] ?? '') + (user.lastName[0] ?? '')}
                  </div>
                )}
                <div>
                  <p className="font-semibold">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">{user.roleName}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => void handleAvatarFileChange(e)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={avatarMutation.isPending}
                  onClick={() => avatarInputRef.current?.click()}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {avatarMutation.isPending ? 'Saving...' : 'Upload Photo'}
                </Button>
                {user.imageUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={avatarMutation.isPending}
                    onClick={() =>
                      void avatarMutation
                        .mutateAsync({ imageUrl: null })
                        .then(() => toast.success('Profile picture removed'))
                        .catch((err) =>
                          toast.error(err instanceof Error ? err.message : 'Failed to remove photo'),
                        )
                    }
                    className="h-8 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
              <div>
                <p className="text-xs text-muted-foreground">Name</p>
                <p className="font-medium">
                  {user.firstName} {user.lastName}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Role</p>
                <Badge variant="outline" className="mt-0.5">
                  {user.roleName}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Username</p>
                <p className="font-mono text-xs">{user.username ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Employee #</p>
                <p className="font-mono text-xs">#{user.employeeId}</p>
              </div>
            </div>
            {user.email && (
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="text-xs sm:text-sm">{user.email}</p>
              </div>
            )}
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setProfileOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </FormDialog>

      <FormDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        title="Change Password"
        description="Update your dashboard login password (minimum 8 characters)."
      >
        <form onSubmit={pwForm.handleSubmit(onSubmitPassword)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cp-cur">Current Password</Label>
            <Input id="cp-cur" type="password" {...pwForm.register('currentPassword')} />
            {pwForm.formState.errors.currentPassword && (
              <p className="text-xs text-destructive">
                {pwForm.formState.errors.currentPassword.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cp-new">New Password</Label>
            <Input id="cp-new" type="password" {...pwForm.register('newPassword')} />
            {pwForm.formState.errors.newPassword && (
              <p className="text-xs text-destructive">
                {pwForm.formState.errors.newPassword.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cp-conf">Confirm New Password</Label>
            <Input id="cp-conf" type="password" {...pwForm.register('confirmPassword')} />
            {pwForm.formState.errors.confirmPassword && (
              <p className="text-xs text-destructive">
                {pwForm.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPasswordOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={changePasswordMutation.isPending}>
              {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
            </Button>
          </div>
        </form>
      </FormDialog>
    </>
  );
}
