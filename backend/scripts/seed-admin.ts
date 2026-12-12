import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import bcrypt from 'bcryptjs';
import { closePool, query, withTransaction } from '../src/db/pool';

async function promptIfMissing(
  rl: readline.Interface,
  envValue: string | undefined,
  label: string,
  defaultValue?: string,
): Promise<string> {
  if (envValue && envValue.trim().length > 0) {
    return envValue.trim();
  }
  const suffix = defaultValue ? ` [${defaultValue}]` : '';
  const answer = (await rl.question(`${label}${suffix}: `)).trim();
  if (answer.length > 0) return answer;
  if (defaultValue !== undefined) return defaultValue;
  throw new Error(`${label} is required`);
}

async function main(): Promise<void> {
  const rl = readline.createInterface({ input, output });

  try {
    const roleResult = await query<{ RoleId: number }>(
      `SELECT RoleId FROM dbo.Role WHERE RoleName = N'Administrator' AND IsActive = 1`,
    );
    const adminRoleId = roleResult.recordset[0]?.RoleId;
    if (!adminRoleId) {
      throw new Error(
        'Administrator role not found in dbo.Role. Apply sql/00_seed_reference_data.sql first.',
      );
    }

    const username = await promptIfMissing(rl, process.env.ADMIN_USERNAME, 'Admin Username', 'admin');
    const existing = await query<{ EmployeeId: number }>(
      `SELECT EmployeeId FROM dbo.LoginEmployee WHERE Username = @username`,
      { username },
    );
    if (existing.recordset[0]) {
      console.log(
        `Administrator user '${username}' already exists (EmployeeId=${existing.recordset[0].EmployeeId}). Nothing to do.`,
      );
      return;
    }

    const password = await promptIfMissing(
      rl,
      process.env.ADMIN_PASSWORD,
      'Admin Password (min 8 chars)',
    );
    if (password.length < 8) {
      throw new Error('Admin Password must be at least 8 characters');
    }

    const firstName = await promptIfMissing(
      rl,
      process.env.ADMIN_FIRST_NAME,
      'First Name',
      'Shop',
    );
    const lastName = await promptIfMissing(
      rl,
      process.env.ADMIN_LAST_NAME,
      'Last Name',
      'Administrator',
    );
    const email = (process.env.ADMIN_EMAIL ?? '').trim() || null;
    const hireDate = new Date().toISOString().slice(0, 10);
    const passwordHash = await bcrypt.hash(password, 10);

    const employeeId = await withTransaction(async (tx) => {
      const inserted = await tx.query<{ EmployeeId: number }>(
        `INSERT INTO dbo.Employee
           (RoleId, FirstName, LastName, Email, HireDate, Salary, IsActive, Type)
         OUTPUT INSERTED.EmployeeId
         VALUES
           (@roleId, @firstName, @lastName, @email, @hireDate, 0, 1, N'Login')`,
        {
          roleId: adminRoleId,
          firstName,
          lastName,
          email,
          hireDate,
        },
      );
      const id = inserted.recordset[0]?.EmployeeId;
      if (!id) throw new Error('Failed to insert Employee row');

      await tx.query(
        `INSERT INTO dbo.LoginEmployee (EmployeeId, Username, PasswordHash)
         VALUES (@employeeId, @username, @passwordHash)`,
        { employeeId: id, username, passwordHash },
      );
      return id;
    });

    console.log(`Created Administrator account '${username}' (EmployeeId=${employeeId}).`);
  } finally {
    rl.close();
    await closePool();
  }
}

main().catch((err) => {
  console.error('Failed to seed administrator:', err instanceof Error ? err.message : err);
  process.exit(1);
});
