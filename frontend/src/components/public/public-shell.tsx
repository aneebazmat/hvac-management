'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, LogIn, Mail, MapPin, Menu, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { useShopProfile } from '@/hooks/use-shop-profile';
import { BrandLogo } from '@/components/common/brand-logo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { ThemeSwitcher } from '@/components/layout/theme-switcher';
import { NavigationLoader } from '@/components/layout/navigation-loader';

const PUBLIC_NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/about' },
  { label: 'Services', href: '/services' },
  { label: 'Blog', href: '/blog' },
  { label: 'Contact Us', href: '/contact' },
];

export function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { isAuthenticated } = useAuth();
  const { data: shop } = useShopProfile();

  const isLinkActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <NavigationLoader />

      <header className="sticky top-0 z-30 border-b bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/75">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(true)}
              aria-label="Open website menu"
              className="md:hidden"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <Link href="/" className="flex items-center gap-3">
              <BrandLogo logoUrl={shop.logoUrl} alt={shop.name} size="lg" />
              <div>
                <p className="text-base font-bold leading-tight tracking-tight text-foreground sm:text-lg">
                  {shop.name}
                </p>
                <p className="hidden text-xs text-muted-foreground sm:block">HVAC &amp; Cooling</p>
              </div>
            </Link>
          </div>

          <nav aria-label="Main website navigation" className="hidden items-center gap-1 md:flex">
            {PUBLIC_NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isLinkActive(link.href)
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <Button size="sm" variant="outline" asChild className="gap-1.5">
              <Link href={isAuthenticated ? '/dashboard' : '/login'}>
                {isAuthenticated ? (
                  <>
                    <LayoutDashboard className="h-4 w-4 text-primary" />
                    <span className="hidden sm:inline">Dashboard</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4 text-primary" />
                    <span className="hidden sm:inline">Staff Login</span>
                  </>
                )}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72">
          <SheetTitle className="flex items-center gap-3 text-base font-bold">
            <BrandLogo logoUrl={shop.logoUrl} alt={shop.name} size="md" />
            {shop.name}
          </SheetTitle>
          <div className="mt-6 flex flex-col gap-1.5">
            {PUBLIC_NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                  isLinkActive(link.href)
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="my-3 h-px bg-border" />
            <Button asChild onClick={() => setMobileOpen(false)}>
              <Link href="/dashboard" className="gap-2">
                <LayoutDashboard className="h-4 w-4" />
                Open Admin Dashboard
              </Link>
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <main className="flex-1">{children}</main>

      <footer className="border-t bg-card">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <BrandLogo logoUrl={shop.logoUrl} alt={shop.name} size="lg" />
              <span className="text-base font-bold text-foreground">{shop.name}</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Air conditioning sales, installation, repair, and genuine appliances.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Explore
            </p>
            <ul className="space-y-1.5 text-muted-foreground">
              {PUBLIC_NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition-colors hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Dubai Service Areas
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Dubai Marina · JBR · Downtown Dubai · Business Bay · Palm Jumeirah · JVC · Al Barsha
              · Mirdif · Al Quoz
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Shop Contact
            </p>
            <div className="space-y-1.5 text-xs text-muted-foreground">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{shop.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="font-mono">{shop.phone}</span>
              </p>
              {shop.email && (
                <p className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{shop.email}</span>
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="border-t px-4 py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {shop.name} ·{' '}
          <Link href="/dashboard" className="text-primary hover:underline">
            Staff Portal
          </Link>
        </div>
      </footer>
    </div>
  );
}
