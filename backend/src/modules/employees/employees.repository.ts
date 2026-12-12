import { query, withTransaction } from '../../db/pool';
import { ConflictError } from '../../utils/appError';
import { buildPaginationMeta, resolveOrderBy } from '../../utils/pagination';
import { hasAnyLinkedRow } from '../../utils/sqlChecks';
import type { RoleName } from '../../types/api.types';
import type { EmployeeListQuery } from './employees.schema';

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
}

export interface EmployeeDetail extends EmployeeSummary {
  addresses: Array<{ addressId: number; address: string }>;
  phones: Array<{ phoneId: number; phoneNumber: string }>;
}

interface RawEmployeeRow {
  EmployeeId: number;
  RoleId: number;
  RoleName: RoleName;
  FirstName: string;
  LastName: string;
  Email: string | null;
  HireDate: Date;
  Salary: number;
  IsActive: boolean;
  CreatedAt: Date;
  Type: 'Login' | 'NonLogin';
  Username: string | null;
  PrimaryPhone: string | null;
}

function formatDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function mapEmployeeSummary(row: RawEmployeeRow): EmployeeSummary {
  return {
    employeeId: row.EmployeeId,
    roleId: row.RoleId,
    roleName: row.RoleName,
    firstName: row.FirstName,
    lastName: row.LastName,
    email: row.Email,
    hireDate: formatDateOnly(new Date(row.HireDate)),
    salary: Number(row.Salary),
    isActive: Boolean(row.IsActive),
    createdAt: new Date(row.CreatedAt).toISOString(),
    type: row.Type,
    username: row.Username,
    primaryPhone: row.PrimaryPhone,
  };
}

export async function listRoles(): Promise<RoleRecord[]> {
  const result = await query<{ RoleId: number; RoleName: RoleName; IsActive: boolean }>(
    `SELECT RoleId, RoleName, IsActive
     FROM dbo.Role
     ORDER BY RoleId ASC`,
  );
  return result.recordset.map((r) => ({
    roleId: r.RoleId,
    roleName: r.RoleName,
    isActive: Boolean(r.IsActive),
  }));
}

export async function findRoleById(roleId: number): Promise<RoleRecord | null> {
  const result = await query<{ RoleId: number; RoleName: RoleName; IsActive: boolean }>(
    `SELECT RoleId, RoleName, IsActive FROM dbo.Role WHERE RoleId = @roleId`,
    { roleId },
  );
  const row = result.recordset[0];
  if (!row) return null;
  return { roleId: row.RoleId, roleName: row.RoleName, isActive: Boolean(row.IsActive) };
}

const EMPLOYEE_SORT_COLUMNS: Record<string, string> = {
  employeeId: 'e.EmployeeId',
  firstName: 'e.FirstName',
  lastName: 'e.LastName',
  roleName: 'r.RoleName',
  hireDate: 'e.HireDate',
  salary: 'e.Salary',
  type: 'e.Type',
  isActive: 'e.IsActive',
};

export async function listEmployees(params: EmployeeListQuery) {
  const conditions: string[] = [];
  const sqlParams: Record<string, unknown> = {
    offset: (params.page - 1) * params.pageSize,
    pageSize: params.pageSize,
  };

  if (params.search) {
    conditions.push(
      `(e.FirstName LIKE @search OR e.LastName LIKE @search OR e.Email LIKE @search OR le.Username LIKE @search)`,
    );
    sqlParams.search = `%${params.search}%`;
  }
  if (params.roleId !== undefined) {
    conditions.push(`e.RoleId = @roleId`);
    sqlParams.roleId = params.roleId;
  }
  if (params.type !== undefined) {
    conditions.push(`e.Type = @type`);
    sqlParams.type = params.type;
  }
  if (params.isActive !== undefined) {
    conditions.push(`e.IsActive = @isActive`);
    sqlParams.isActive = params.isActive ? 1 : 0;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(params.sort, EMPLOYEE_SORT_COLUMNS, 'e.EmployeeId DESC');

  const countResult = await query<{ Total: number }>(
    `SELECT COUNT(*) AS Total
     FROM dbo.Employee e
     INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
     LEFT JOIN dbo.LoginEmployee le ON le.EmployeeId = e.EmployeeId
     ${whereClause}`,
    sqlParams,
  );
  const total = countResult.recordset[0]?.Total ?? 0;

  const listResult = await query<RawEmployeeRow>(
    `SELECT
       e.EmployeeId,
       e.RoleId,
       r.RoleName,
       e.FirstName,
       e.LastName,
       e.Email,
       e.HireDate,
       e.Salary,
       e.IsActive,
       e.CreatedAt,
       e.Type,
       le.Username,
       (
         SELECT TOP 1 p.PhoneNumber
         FROM dbo.EmployeePhoneNumber p
         WHERE p.EmployeeId = e.EmployeeId
         ORDER BY p.PhoneId ASC
       ) AS PrimaryPhone
     FROM dbo.Employee e
     INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
     LEFT JOIN dbo.LoginEmployee le ON le.EmployeeId = e.EmployeeId
     ${whereClause}
     ORDER BY ${orderBy}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    sqlParams,
  );

  return {
    items: listResult.recordset.map(mapEmployeeSummary),
    pagination: buildPaginationMeta(params.page, params.pageSize, total),
  };
}

export async function findEmployeeById(employeeId: number): Promise<EmployeeDetail | null> {
  const empResult = await query<RawEmployeeRow>(
    `SELECT
       e.EmployeeId,
       e.RoleId,
       r.RoleName,
       e.FirstName,
       e.LastName,
       e.Email,
       e.HireDate,
       e.Salary,
       e.IsActive,
       e.CreatedAt,
       e.Type,
       le.Username,
       NULL AS PrimaryPhone
     FROM dbo.Employee e
     INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
     LEFT JOIN dbo.LoginEmployee le ON le.EmployeeId = e.EmployeeId
     WHERE e.EmployeeId = @employeeId`,
    { employeeId },
  );

  const row = empResult.recordset[0];
  if (!row) return null;

  const [addrRes, phoneRes] = await Promise.all([
    query<{ AddressId: number; Address: string }>(
      `SELECT AddressId, Address FROM dbo.EmployeeAddress WHERE EmployeeId = @employeeId ORDER BY AddressId ASC`,
      { employeeId },
    ),
    query<{ PhoneId: number; PhoneNumber: string }>(
      `SELECT PhoneId, PhoneNumber FROM dbo.EmployeePhoneNumber WHERE EmployeeId = @employeeId ORDER BY PhoneId ASC`,
      { employeeId },
    ),
  ]);

  const summary = mapEmployeeSummary(row);
  return {
    ...summary,
    primaryPhone: phoneRes.recordset[0]?.PhoneNumber ?? null,
    addresses: addrRes.recordset.map((a) => ({ addressId: a.AddressId, address: a.Address })),
    phones: phoneRes.recordset.map((p) => ({ phoneId: p.PhoneId, phoneNumber: p.PhoneNumber })),
  };
}

export interface CreateEmployeeRepoData {
  roleId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  hireDate: string;
  salary: number;
  isActive: boolean;
  type: 'Login' | 'NonLogin';
  username?: string;
  passwordHash?: string;
  addresses: string[];
  phones: string[];
}

export async function createEmployee(data: CreateEmployeeRepoData): Promise<EmployeeDetail> {
  const createdId = await withTransaction(async (tx) => {
    const empInsert = await tx.query<{ EmployeeId: number }>(
      `INSERT INTO dbo.Employee
         (RoleId, FirstName, LastName, Email, HireDate, Salary, IsActive, Type)
       OUTPUT INSERTED.EmployeeId
       VALUES
         (@roleId, @firstName, @lastName, @email, @hireDate, @salary, @isActive, @type)`,
      {
        roleId: data.roleId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        hireDate: data.hireDate,
        salary: data.salary,
        isActive: data.isActive ? 1 : 0,
        type: data.type,
      },
    );

    const employeeId = empInsert.recordset[0]?.EmployeeId;
    if (!employeeId) {
      throw new Error('Failed to create Employee record');
    }

    if (data.type === 'Login' && data.username && data.passwordHash) {
      await tx.query(
        `INSERT INTO dbo.LoginEmployee (EmployeeId, Username, PasswordHash)
         VALUES (@employeeId, @username, @passwordHash)`,
        {
          employeeId,
          username: data.username,
          passwordHash: data.passwordHash,
        },
      );
    }

    for (const address of data.addresses) {
      await tx.query(
        `INSERT INTO dbo.EmployeeAddress (EmployeeId, Address) VALUES (@employeeId, @address)`,
        { employeeId, address },
      );
    }

    for (const phoneNumber of data.phones) {
      await tx.query(
        `INSERT INTO dbo.EmployeePhoneNumber (EmployeeId, PhoneNumber) VALUES (@employeeId, @phoneNumber)`,
        { employeeId, phoneNumber },
      );
    }

    return employeeId;
  });

  const detail = await findEmployeeById(createdId);
  if (!detail) {
    throw new Error('Created employee could not be loaded');
  }
  return detail;
}

export interface UpdateEmployeeRepoData {
  employeeId: number;
  roleId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  hireDate: string;
  salary: number;
  isActive: boolean;
  type: 'Login' | 'NonLogin';
  username?: string;
  passwordHash?: string;
  removeLogin?: boolean;
  addresses?: string[];
  phones?: string[];
}

export async function updateEmployee(data: UpdateEmployeeRepoData): Promise<EmployeeDetail> {
  await withTransaction(async (tx) => {
    await tx.query(
      `UPDATE dbo.Employee
       SET RoleId = @roleId,
           FirstName = @firstName,
           LastName = @lastName,
           Email = @email,
           HireDate = @hireDate,
           Salary = @salary,
           IsActive = @isActive,
           Type = @type
       WHERE EmployeeId = @employeeId`,
      {
        employeeId: data.employeeId,
        roleId: data.roleId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        hireDate: data.hireDate,
        salary: data.salary,
        isActive: data.isActive ? 1 : 0,
        type: data.type,
      },
    );

    if (data.removeLogin) {
      await tx.query(`DELETE FROM dbo.LoginEmployee WHERE EmployeeId = @employeeId`, {
        employeeId: data.employeeId,
      });
    } else if (data.type === 'Login' && data.username) {
      const existingLogin = await tx.query<{ EmployeeId: number }>(
        `SELECT EmployeeId FROM dbo.LoginEmployee WHERE EmployeeId = @employeeId`,
        { employeeId: data.employeeId },
      );
      if (existingLogin.recordset[0]) {
        if (data.passwordHash) {
          await tx.query(
            `UPDATE dbo.LoginEmployee
             SET Username = @username, PasswordHash = @passwordHash
             WHERE EmployeeId = @employeeId`,
            {
              employeeId: data.employeeId,
              username: data.username,
              passwordHash: data.passwordHash,
            },
          );
        } else {
          await tx.query(
            `UPDATE dbo.LoginEmployee
             SET Username = @username
             WHERE EmployeeId = @employeeId`,
            {
              employeeId: data.employeeId,
              username: data.username,
            },
          );
        }
      } else if (data.passwordHash) {
        await tx.query(
          `INSERT INTO dbo.LoginEmployee (EmployeeId, Username, PasswordHash)
           VALUES (@employeeId, @username, @passwordHash)`,
          {
            employeeId: data.employeeId,
            username: data.username,
            passwordHash: data.passwordHash,
          },
        );
      }
    }

    if (data.addresses !== undefined) {
      await tx.query(`DELETE FROM dbo.EmployeeAddress WHERE EmployeeId = @employeeId`, {
        employeeId: data.employeeId,
      });
      for (const address of data.addresses) {
        await tx.query(
          `INSERT INTO dbo.EmployeeAddress (EmployeeId, Address) VALUES (@employeeId, @address)`,
          { employeeId: data.employeeId, address },
        );
      }
    }

    if (data.phones !== undefined) {
      await tx.query(`DELETE FROM dbo.EmployeePhoneNumber WHERE EmployeeId = @employeeId`, {
        employeeId: data.employeeId,
      });
      for (const phoneNumber of data.phones) {
        await tx.query(
          `INSERT INTO dbo.EmployeePhoneNumber (EmployeeId, PhoneNumber) VALUES (@employeeId, @phoneNumber)`,
          { employeeId: data.employeeId, phoneNumber },
        );
      }
    }
  });

  const detail = await findEmployeeById(data.employeeId);
  if (!detail) {
    throw new Error('Updated employee could not be loaded');
  }
  return detail;
}

export async function softDeactivateEmployee(employeeId: number): Promise<void> {
  await query(
    `UPDATE dbo.Employee SET IsActive = 0 WHERE EmployeeId = @employeeId`,
    { employeeId },
  );
}

export async function deleteEmployeePermanent(employeeId: number): Promise<void> {
  await withTransaction(async (tx) => {
    const linked = await hasAnyLinkedRow(
      [
        { table: 'dbo.Sale', where: 'EmployeeId = @employeeId' },
        { table: 'dbo.Purchase', where: 'EmployeeId = @employeeId' },
        { table: 'dbo.Payment', where: 'EmployeeResponsibleId = @employeeId' },
        { table: 'dbo.Expense', where: 'EmployeeId = @employeeId' },
        { table: 'dbo.StockMovement', where: 'EmployeeResponsibleId = @employeeId' },
        { table: 'dbo.ServiceOrder', where: 'CreatedByEmployeeId = @employeeId' },
        { table: 'dbo.ServiceAssignment', where: 'EmployeeId = @employeeId' },
      ],
      { employeeId },
      tx,
    );
    if (linked) {
      throw new ConflictError(
        'Cannot delete employee with linked sales, purchases, payments, expenses, or service history. Deactivate them instead.',
      );
    }

    await tx.query(`DELETE FROM dbo.EmployeeAddress WHERE EmployeeId = @employeeId`, { employeeId });
    await tx.query(`DELETE FROM dbo.EmployeePhoneNumber WHERE EmployeeId = @employeeId`, {
      employeeId,
    });
    await tx.query(`DELETE FROM dbo.LoginEmployee WHERE EmployeeId = @employeeId`, { employeeId });
    await tx.query(`DELETE FROM dbo.Employee WHERE EmployeeId = @employeeId`, { employeeId });
  });
}

export async function countActiveAdministrators(): Promise<number> {
  const result = await query<{ Total: number }>(
    `SELECT COUNT(*) AS Total
     FROM dbo.Employee e
     INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
     WHERE e.IsActive = 1 AND r.RoleName = N'Administrator'`,
  );
  return result.recordset[0]?.Total ?? 0;
}
