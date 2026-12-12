export type RoleName =
  | 'Administrator'
  | 'Manager'
  | 'Sales Staff'
  | 'InventoryStaff'
  | 'Technician';

export interface RoleRecord {
  roleId: number;
  roleName: RoleName;
  isActive: boolean;
}

export interface EmployeeSummary {
  employeeId: number;
  roleId: number;
  roleName: RoleName;
  firstName: string;
  lastName: string;
  email: string | null;
  hireDate: string;
  salary: number;
  isActive: boolean;
  createdAt: string;
  type: 'Login' | 'NonLogin';
  username: string | null;
  primaryPhone: string | null;
  imageUrl?: string | null;
}

export interface EmployeeDetail extends EmployeeSummary {
  addresses: Array<{ addressId: number; address: string }>;
  phones: Array<{ phoneId: number; phoneNumber: string }>;
  sessionExpiresAt?: string | null;
  idleTimeoutMinutes?: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface LoginResponse {
  user: {
    employeeId: number;
    username: string;
    roleId: number;
    role: RoleName;
    firstName: string;
    lastName: string;
    email: string | null;
  };
  token: string;
  expiresAt?: string;
  expiresInSeconds?: number;
  idleTimeoutMinutes?: number;
}
