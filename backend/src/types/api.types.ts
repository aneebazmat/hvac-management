export type RoleName =
  | 'Administrator'
  | 'Manager'
  | 'Sales Staff'
  | 'InventoryStaff'
  | 'Technician';

export interface AuthUser {
  employeeId: number;
  username: string;
  role: RoleName;
  firstName: string;
  lastName: string;
  tokenExp?: number;
}
