import bcrypt from 'bcryptjs';
import { UnauthorizedError, ValidationError } from '../../utils/appError';
import { signAuthToken } from '../../utils/jwt';
import {
  findLoginByUsername,
  findLoginPasswordByEmployeeId,
  updatePasswordHash,
} from './auth.repository';
import { findEmployeeById } from '../employees/employees.repository';
import {
  getEmployeeImageUrl,
  saveUploadedImage,
  setEmployeeImage,
} from '../media/media.service';
import type { ChangePasswordInput, LoginInput, UpdateMyAvatarInput } from './auth.schema';

export const BCRYPT_SALT_ROUNDS = 10;

export async function login(input: LoginInput) {
  const userRow = await findLoginByUsername(input.username);
  if (!userRow) {
    throw new UnauthorizedError('Invalid username or password');
  }

  if (!userRow.EmployeeIsActive || !userRow.RoleIsActive || userRow.Type !== 'Login') {
    throw new UnauthorizedError('Account is inactive or not permitted to sign in');
  }

  const passwordMatches = await bcrypt.compare(input.password, userRow.PasswordHash);
  if (!passwordMatches) {
    throw new UnauthorizedError('Invalid username or password');
  }

  const token = signAuthToken({
    sub: userRow.EmployeeId,
    username: userRow.Username,
    role: userRow.RoleName,
  });

  return {
    token,
    user: {
      employeeId: userRow.EmployeeId,
      username: userRow.Username,
      roleId: userRow.RoleId,
      role: userRow.RoleName,
      firstName: userRow.FirstName,
      lastName: userRow.LastName,
      email: userRow.Email,
    },
  };
}

export async function getCurrentProfile(employeeId: number) {
  const employee = await findEmployeeById(employeeId);
  if (!employee) {
    throw new UnauthorizedError('Authenticated employee record not found');
  }
  const imageUrl = await getEmployeeImageUrl(employeeId);
  return { ...employee, imageUrl };
}

export async function updateMyAvatar(
  employeeId: number,
  input: UpdateMyAvatarInput,
): Promise<{ imageUrl: string | null }> {
  let nextUrl: string | null = null;
  if ('dataUrl' in input) {
    const saved = await saveUploadedImage(input.fileName, input.dataUrl, employeeId);
    nextUrl = saved.url;
  }
  await setEmployeeImage(employeeId, nextUrl);
  return { imageUrl: nextUrl };
}

export async function changePassword(employeeId: number, input: ChangePasswordInput): Promise<void> {
  const loginRow = await findLoginPasswordByEmployeeId(employeeId);
  if (!loginRow) {
    throw new UnauthorizedError('Login account not found');
  }

  const matches = await bcrypt.compare(input.currentPassword, loginRow.PasswordHash);
  if (!matches) {
    throw new ValidationError('Current password is incorrect');
  }

  const newHash = await bcrypt.hash(input.newPassword, BCRYPT_SALT_ROUNDS);
  await updatePasswordHash(employeeId, newHash);
}
