import type { RoleName } from '@/types/auth';

export const ROLE_ROUTE_PERMISSIONS: Array<{ prefix: string; roles: readonly RoleName[] }> = [
  { prefix: '/employees', roles: ['Administrator', 'Manager'] },
  { prefix: '/finance', roles: ['Administrator', 'Manager'] },
  { prefix: '/settings', roles: ['Administrator'] },
  { prefix: '/purchases', roles: ['Administrator', 'Manager', 'InventoryStaff'] },
  { prefix: '/suppliers', roles: ['Administrator', 'Manager', 'InventoryStaff'] },
  { prefix: '/sales', roles: ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff'] },
  { prefix: '/customers', roles: ['Administrator', 'Manager', 'Sales Staff', 'Technician'] },
  { prefix: '/service-orders', roles: ['Administrator', 'Manager', 'Sales Staff', 'Technician'] },
  {
    prefix: '/catalog',
    roles: ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  },
  {
    prefix: '/inventory',
    roles: ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  },
  {
    prefix: '/warehouses',
    roles: ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  },
  {
    prefix: '/reports',
    roles: ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  },
  {
    prefix: '/dashboard',
    roles: ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  },
];

export function canAccessRoute(role: RoleName | null | undefined, pathname: string): boolean {
  if (!role) return false;
  const matched = ROLE_ROUTE_PERMISSIONS.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`),
  );
  if (!matched) return true;
  return matched.roles.includes(role);
}

export function hasAnyRole(role: RoleName | null | undefined, allowed: readonly RoleName[]): boolean {
  return Boolean(role && allowed.includes(role));
}

export const rbac = {
  canReadEmployees: (role?: RoleName | null) => hasAnyRole(role, ['Administrator', 'Manager']),
  canWriteEmployees: (role?: RoleName | null) => hasAnyRole(role, ['Administrator']),
  canWriteCatalog: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'InventoryStaff']),
  canWriteCustomers: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'Sales Staff']),
  canWriteWarehousesInventory: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'InventoryStaff']),
  canManageSuppliers: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'InventoryStaff']),
  canManagePurchases: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'InventoryStaff']),
  canRecordPurchasePayments: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager']),
  canManageSales: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'Sales Staff']),
  canCollectPayments: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'Sales Staff']),
  canDispatchServiceOrders: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'Sales Staff']),
  canManageServiceTypes: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager']),
  canAccessFinance: (role?: RoleName | null) => hasAnyRole(role, ['Administrator', 'Manager']),
  canEditShopProfile: (role?: RoleName | null) => hasAnyRole(role, ['Administrator']),
  canManageBlog: (role?: RoleName | null) => hasAnyRole(role, ['Administrator', 'Manager']),
  canManageInquiries: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager', 'Sales Staff']),
  canSwitchDashboardPerspective: (role?: RoleName | null) =>
    hasAnyRole(role, ['Administrator', 'Manager']),
};

