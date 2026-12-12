'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  Globe,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { canAccessRoute } from '@/lib/rbac';
import { useAuth } from '@/hooks/use-auth';
import { useShopProfile } from '@/hooks/use-shop-profile';
import { BrandLogo } from '@/components/common/brand-logo';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      { label: 'Reports', href: '/reports', icon: BarChart3 },
    ],
  },
  {
    title: 'Sales & Service',
    items: [
      { label: 'Sales', href: '/sales', icon: Receipt },
      { label: 'Service Orders', href: '/service-orders', icon: Wrench },
      { label: 'Customers', href: '/customers', icon: Users },
    ],
  },
  {
    title: 'Inventory & Purchasing',
    items: [
      { label: 'Product Catalog', href: '/catalog', icon: Package },
      { label: 'Inventory & Units', href: '/inventory', icon: Boxes },
      { label: 'Purchases', href: '/purchases', icon: ShoppingCart },
      { label: 'Suppliers', href: '/suppliers', icon: Truck },
      { label: 'Warehouses', href: '/warehouses', icon: Building2 },
    ],
  },
  {
    title: 'People',
    items: [{ label: 'Employees', href: '/employees', icon: UserCheck }],
  },
  {
    title: 'Finance',
    items: [{ label: 'Payments & Expenses', href: '/finance', icon: Wallet }],
  },
  {
    title: 'Settings',
    items: [
      { label: 'Shop Profile', href: '/settings', icon: Settings },
      { label: 'Public Website', href: '/', icon: Globe },
    ],
  },
];

interface SidebarContentProps {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export function SidebarContent({
  collapsed,
  onToggleCollapse,
  onNavigate,
}: SidebarContentProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { data: shopProfile } = useShopProfile();
  const visibleGroups = React.useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.href === '/' || canAccessRoute(user?.roleName, item.href),
      ),
    })).filter((group) => group.items.length > 0);
  }, [user?.roleName]);

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex h-full flex-col bg-card text-card-foreground">
        <div
          className={cn(
            'flex h-16 items-center border-b px-3',
            collapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex items-center gap-3 overflow-hidden rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo
              logoUrl={shopProfile.logoUrl}
              alt={shopProfile.name}
              size={collapsed ? 'sm' : 'md'}
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight">{shopProfile.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">HVAC Operations</p>
              </div>
            )}
          </Link>

          {onToggleCollapse && !collapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="hidden h-8 w-8 md:inline-flex"
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              {!collapsed ? (
                <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </p>
              ) : (
                <div className="mx-2 my-1 h-px bg-border" />
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === '/'
                    ? pathname === '/'
                    : item.href === '/dashboard'
                      ? pathname === '/dashboard'
                      : pathname.startsWith(item.href);

                const linkEl = (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      collapsed && 'justify-center px-2',
                    )}
                  >
                    <Icon className={cn('h-4 w-4 shrink-0', isActive && 'text-primary')} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );

                if (collapsed) {
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  );
                }

                return linkEl;
              })}
            </div>
          ))}
        </nav>

        {onToggleCollapse && collapsed && (
          <div className="hidden border-t p-2 md:flex md:justify-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="h-8 w-8"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </Button>
          </div>
        )}

        {!collapsed && (
          <div className="border-t px-3 py-2.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <ClipboardList className="h-3.5 w-3.5 text-primary" />
              <span className="truncate">{user?.roleName ?? 'Staff'} Workspace</span>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

// Keep unused icon import clean if referenced later
export type { ShoppingBag };
