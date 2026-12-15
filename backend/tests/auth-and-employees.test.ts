import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import * as dbPool from '../src/db/pool';
import { signAuthToken } from '../src/utils/jwt';

vi.mock('../src/db/pool', async () => {
  const actual = await vi.importActual<typeof import('../src/db/pool')>('../src/db/pool');
  return {
    ...actual,
    query: vi.fn(),
    withTransaction: vi.fn(),
  };
});

vi.mock('../src/modules/media/media.service', async () => {
  const actual = await vi.importActual<typeof import('../src/modules/media/media.service')>(
    '../src/modules/media/media.service',
  );
  return {
    ...actual,
    getEmployeeImageMap: vi.fn().mockResolvedValue({}),
    getEmployeeImageUrl: vi.fn().mockResolvedValue(null),
    setEmployeeImage: vi.fn().mockResolvedValue(undefined),
    saveUploadedImage: vi.fn().mockResolvedValue({ mediaAssetId: 44, url: '/api/v1/media/assets/44' }),
  };
});

import { ConflictError } from '../src/utils/appError';

function sqlResult<T>(rows: T[]) {
  return {
    recordset: rows,
    recordsets: [rows],
    output: {},
    rowsAffected: [rows.length],
  } as never;
}

function authRow(employeeId = 1, role: string = 'Administrator', username = 'admin') {
  return sqlResult([
    {
      EmployeeId: employeeId,
      FirstName: 'Shop',
      LastName: 'Admin',
      Type: 'Login',
      EmployeeIsActive: true,
      RoleName: role,
      RoleIsActive: true,
      Username: username,
    },
  ]);
}

function bearerFor(employeeId = 1, role: 'Administrator' | 'Manager' | 'Sales Staff' | 'InventoryStaff' | 'Technician' = 'Administrator', username = 'admin') {
  return `Bearer ${signAuthToken({ sub: employeeId, username, role })}`;
}

describe('M1 Auth Service & Employees API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logs in an active Login employee and sets an httpOnly cookie', async () => {
    const hash = await bcrypt.hash('Secret123!', 10);

    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          EmployeeId: 1,
          RoleId: 1,
          RoleName: 'Administrator',
          RoleIsActive: true,
          FirstName: 'Shop',
          LastName: 'Admin',
          Email: 'admin@shop.local',
          Type: 'Login',
          EmployeeIsActive: true,
          Username: 'admin',
          PasswordHash: hash,
        },
      ]),
    );

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'Secret123!' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('Administrator');
    expect(res.body.data.expiresInSeconds).toBe(1800);
    expect(res.body.data.idleTimeoutMinutes).toBe(15);
    expect(typeof res.body.data.expiresAt).toBe('string');
    const cookies = res.headers['set-cookie'];
    expect(Array.isArray(cookies)).toBe(true);
    expect(cookies?.[0]).toMatch(/hvac_token=/);
    expect(cookies?.[0]).toMatch(/Max-Age=1800/i);
    expect(cookies?.[0]).toMatch(/HttpOnly/i);
  });

  it('rejects expired JWT tokens with 401 and clears the auth cookie', async () => {
    const expiredToken = jwt.sign(
      { sub: 1, username: 'admin', role: 'Administrator' },
      env.JWT_SECRET,
      { expiresIn: -10 },
    );

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.headers['set-cookie']?.[0]).toMatch(/hvac_token=;/);
  });

  it('rejects untrusted origins on cookie-authenticated state-changing requests', async () => {
    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', `${env.COOKIE_NAME}=session-token`)
      .set('Origin', 'https://attacker.example');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows trusted-origin cookie-authenticated logout', async () => {
    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', `${env.COOKIE_NAME}=session-token`)
      .set('Origin', 'http://localhost:3000');

    expect(res.status).toBe(200);
    expect(res.body.data.loggedOut).toBe(true);
  });

  it('rejects NonLogin employees at /auth/login', async () => {
    const hash = await bcrypt.hash('Secret123!', 10);
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          EmployeeId: 5,
          RoleId: 5,
          RoleName: 'Technician',
          RoleIsActive: true,
          FirstName: 'Helper',
          LastName: 'One',
          Email: null,
          Type: 'NonLogin',
          EmployeeIsActive: true,
          Username: 'helper1',
          PasswordHash: hash,
        },
      ]),
    );

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'helper1', password: 'Secret123!' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('validates Login fields when creating an employee (400)', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(authRow(5, 'Administrator', 'aneebazmat'));

    const res = await request(app)
      .post('/api/v1/employees')
      .set('Authorization', bearerFor(5, 'Administrator', 'aneebazmat'))
      .send({
        roleId: 3,
        firstName: 'Bilal',
        lastName: 'Sales',
        hireDate: '2026-02-01',
        salary: 30000,
        type: 'Login',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents deactivating the last active Administrator (422)', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(authRow(5, 'Administrator', 'aneebazmat'))
      // findEmployeeById -> employee + addresses + phones
      .mockResolvedValueOnce(
        sqlResult([
          {
            EmployeeId: 1,
            RoleId: 1,
            RoleName: 'Administrator',
            FirstName: 'Shop',
            LastName: 'Admin',
            Email: null,
            HireDate: new Date('2026-01-01'),
            Salary: 0,
            IsActive: true,
            CreatedAt: new Date('2026-01-01'),
            Type: 'Login',
            Username: 'admin',
            PrimaryPhone: null,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]))
      // countActiveAdministrators
      .mockResolvedValueOnce(sqlResult([{ Total: 1 }]));

    const res = await request(app)
      .delete('/api/v1/employees/1')
      .set('Authorization', bearerFor(5, 'Administrator', 'aneebazmat'));

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });

  it('permanently deletes an unlinked employee and returns 409 when linked history exists', async () => {
    const helperRow = {
      EmployeeId: 8,
      RoleId: 4,
      RoleName: 'InventoryStaff',
      FirstName: 'Tariq',
      LastName: 'Aziz',
      Email: null,
      HireDate: new Date('2026-02-01'),
      Salary: 35000,
      IsActive: true,
      CreatedAt: new Date('2026-02-01'),
      Type: 'NonLogin',
      Username: null,
      PrimaryPhone: null,
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(authRow(5, 'Administrator', 'aneebazmat'))
      .mockResolvedValueOnce(sqlResult([helperRow]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));
    vi.mocked(dbPool.withTransaction).mockResolvedValueOnce(undefined as never);

    const okRes = await request(app)
      .delete('/api/v1/employees/8?permanent=true')
      .set('Authorization', bearerFor(5, 'Administrator', 'aneebazmat'));
    expect(okRes.status).toBe(200);
    expect(okRes.body.data).toEqual({ deleted: true, employeeId: 8 });
    expect(dbPool.withTransaction).toHaveBeenCalledTimes(1);

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(authRow(5, 'Administrator', 'aneebazmat'))
      .mockResolvedValueOnce(sqlResult([helperRow]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));
    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(
      new ConflictError('Cannot delete employee with linked history'),
    );

    const conflictRes = await request(app)
      .delete('/api/v1/employees/8?permanent=true')
      .set('Authorization', bearerFor(5, 'Administrator', 'aneebazmat'));
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('CONFLICT');
  });

  it('allows any authenticated employee to upload or remove their own profile picture', async () => {
    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    vi.mocked(dbPool.query).mockResolvedValueOnce(authRow(1, 'Technician', 'saadali'));

    const res = await request(app)
      .post('/api/v1/auth/me/avatar')
      .set('Authorization', bearerFor(1, 'Technician', 'saadali'))
      .send({ fileName: 'avatar.png', dataUrl: tinyPng });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ imageUrl: '/api/v1/media/assets/44' });
  });
});
