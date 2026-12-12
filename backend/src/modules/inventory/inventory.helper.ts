import { query, type SqlParams } from '../../db/pool';
import { BusinessRuleError } from '../../utils/appError';

const DEFAULT_ROLE_PRIORITY = [
  'Administrator',
  'Manager',
  'Sales Staff',
  'InventoryStaff',
  'Technician',
] as const;

export async function resolveResponsibleEmployeeId(
  explicitEmployeeId?: number | null,
  authenticatedEmployeeId?: number | null,
  preferredRoles: readonly string[] = DEFAULT_ROLE_PRIORITY,
): Promise<number> {
  if (explicitEmployeeId && explicitEmployeeId > 0) {
    return explicitEmployeeId;
  }
  if (authenticatedEmployeeId && authenticatedEmployeeId > 0) {
    return authenticatedEmployeeId;
  }

  const roles = preferredRoles.length > 0 ? preferredRoles : DEFAULT_ROLE_PRIORITY;
  const params: SqlParams = {};
  const whenClauses = roles.map((role, index) => {
    const key = `rolePriority${index}`;
    params[key] = role;
    return `WHEN @${key} THEN ${index}`;
  });

  const fallback = await query<{ EmployeeId: number }>(
    `SELECT TOP 1 e.EmployeeId
     FROM dbo.Employee e
     INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
     WHERE ISNULL(e.IsActive, 1) = 1
       AND ISNULL(r.IsActive, 1) = 1
     ORDER BY
       CASE r.RoleName
         ${whenClauses.join('\n         ')}
         ELSE ${roles.length}
       END ASC,
       e.EmployeeId ASC`,
    params,
  );

  const row = fallback.recordset[0];
  if (!row) {
    throw new BusinessRuleError(
      'No active employee found to attribute this operation. Create an employee or specify employeeResponsibleId.',
    );
  }
  return row.EmployeeId;
}
