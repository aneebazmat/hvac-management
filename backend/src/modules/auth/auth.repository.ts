import { query } from '../../db/pool';
import type { RoleName } from '../../types/api.types';

export interface LoginCredentialRow {
  EmployeeId: number;
  RoleId: number;
  RoleName: RoleName;
  RoleIsActive: boolean;
  FirstName: string;
  LastName: string;
  Email: string | null;
  Type: string;
  EmployeeIsActive: boolean;
  Username: string;
  PasswordHash: string;
}

export async function findLoginByUsername(username: string): Promise<LoginCredentialRow | null> {
  const result = await query<LoginCredentialRow>(
    `SELECT
       e.EmployeeId,
       e.RoleId,
       r.RoleName,
       r.IsActive AS RoleIsActive,
       e.FirstName,
       e.LastName,
       e.Email,
       e.Type,
       e.IsActive AS EmployeeIsActive,
       le.Username,
       le.PasswordHash
     FROM dbo.LoginEmployee le
     INNER JOIN dbo.Employee e ON e.EmployeeId = le.EmployeeId
     INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
     WHERE le.Username = @username`,
    { username },
  );
  return result.recordset[0] ?? null;
}

export async function findLoginPasswordByEmployeeId(
  employeeId: number,
): Promise<{ EmployeeId: number; PasswordHash: string } | null> {
  const result = await query<{ EmployeeId: number; PasswordHash: string }>(
    `SELECT EmployeeId, PasswordHash
     FROM dbo.LoginEmployee
     WHERE EmployeeId = @employeeId`,
    { employeeId },
  );
  return result.recordset[0] ?? null;
}

export async function updatePasswordHash(employeeId: number, passwordHash: string): Promise<void> {
  await query(
    `UPDATE dbo.LoginEmployee
     SET PasswordHash = @passwordHash
     WHERE EmployeeId = @employeeId`,
    { employeeId, passwordHash },
  );
}
