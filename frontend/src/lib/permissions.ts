import type { RoleName } from '@/types/auth';

const NAV_ACCESS_BY_ROLE: Record<string, RoleName[]> = {
  '/': ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  '/reports': ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  '/sales': ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff'],
  '/service-orders': ['Administrator', 'Manager', 'Sales Staff', 'Technician'],
  '/customers': ['Administrator', 'Manager', 'Sales Staff', 'Technician'],
  '/catalog': ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  '/inventory': ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  '/purchases': ['Administrator', 'Manager', 'InventoryStaff'],
  '/suppliers': ['Administrator', 'Manager', 'InventoryStaff'],
  '/warehouses': ['Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'],
  '/employees': ['Administrator', 'Manager'],
  '/finance': ['Administrator', 'Manager'],
  '/settings': ['Administrator'],
};

export function canAccessNav(role: RoleName | undefined, href: string): boolean {
  if (!role) return false;
  const allowed = NAV_ACCESS_BY_ROLE[href];
  if (!allowed) return false;
  return allowed.includes(role);
}

export function canReadEmployees(role: RoleName | undefined): boolean {
  return role === 'Administrator' || role === 'Manager';
}

export function canWriteEmployees(role: RoleName | undefined): boolean {
  return role === 'Administrator';
}

export function canWriteCatalog(role: RoleName | undefined): boolean {
  return role === 'Administrator' || role === 'Manager' || role === 'InventoryStaff';
}
