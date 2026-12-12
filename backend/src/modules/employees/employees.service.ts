import bcrypt from 'bcryptjs';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../utils/appError';
import type { AuthUser } from '../../types/api.types';
import { BCRYPT_SALT_ROUNDS, changePassword } from '../auth/auth.service';
import { findLoginPasswordByEmployeeId, updatePasswordHash } from '../auth/auth.repository';
import {
  getEmployeeImageMap,
  getEmployeeImageUrl,
  setEmployeeImage,
} from '../media/media.service';
import * as employeesRepo from './employees.repository';
import type {
  CreateEmployeeInput,
  EmployeeListQuery,
  ResetPasswordInput,
  UpdateEmployeeInput,
} from './employees.schema';

export async function listRoles() {
  return employeesRepo.listRoles();
}

export async function listEmployees(query: EmployeeListQuery) {
  const result = await employeesRepo.listEmployees(query);
  if (result.items.length === 0) {
    return { ...result, items: [] };
  }
  const imageMap = await getEmployeeImageMap();
  return {
    ...result,
    items: result.items.map((item) => ({
      ...item,
      imageUrl: imageMap[String(item.employeeId)] ?? null,
    })),
  };
}

export async function getEmployeeById(employeeId: number, actor?: AuthUser) {
  if (actor) {
    const isPrivileged = actor.role === 'Administrator' || actor.role === 'Manager';
    if (!isPrivileged && !(actor.role === 'Technician' && actor.employeeId === employeeId)) {
      throw new ForbiddenError('You can only view your own employee profile');
    }
  }

  const employee = await employeesRepo.findEmployeeById(employeeId);
  if (!employee) {
    throw new NotFoundError('Employee not found');
  }
  const imageUrl = await getEmployeeImageUrl(employeeId);
  return { ...employee, imageUrl };
}

export async function createEmployee(input: CreateEmployeeInput) {
  const role = await employeesRepo.findRoleById(input.roleId);
  if (!role || !role.isActive) {
    throw new ValidationError('Selected role does not exist or is inactive');
  }

  let passwordHash: string | undefined;
  if (input.type === 'Login') {
    if (!input.username || !input.password) {
      throw new ValidationError('Username and password are required for Login employees');
    }
    passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
  }

  const created = await employeesRepo.createEmployee({
    roleId: input.roleId,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email ?? null,
    hireDate: input.hireDate,
    salary: input.salary,
    isActive: input.isActive,
    type: input.type,
    username: input.type === 'Login' ? input.username : undefined,
    passwordHash,
    addresses: input.addresses,
    phones: input.phones,
  });

  if (input.imageUrl) {
    await setEmployeeImage(created.employeeId, input.imageUrl);
  }

  return {
    ...created,
    imageUrl: input.imageUrl ?? null,
  };
}

export async function updateEmployee(
  employeeId: number,
  input: UpdateEmployeeInput,
  actor?: AuthUser,
) {
  const existing = await employeesRepo.findEmployeeById(employeeId);
  if (!existing) {
    throw new NotFoundError('Employee not found');
  }

  if (actor && employeeId === actor.employeeId && input.isActive === false) {
    throw new BusinessRuleError('You cannot deactivate your own account');
  }
  if (actor && employeeId === actor.employeeId && input.type === 'NonLogin') {
    throw new BusinessRuleError('You cannot remove login access from your own account');
  }

  const nextRoleId = input.roleId ?? existing.roleId;
  let nextRoleName = existing.roleName;
  if (input.roleId !== undefined) {
    const role = await employeesRepo.findRoleById(input.roleId);
    if (!role || !role.isActive) {
      throw new ValidationError('Selected role does not exist or is inactive');
    }
    nextRoleName = role.roleName;
    if (actor && employeeId === actor.employeeId && role.roleName !== 'Administrator') {
      throw new BusinessRuleError('You cannot remove your own Administrator role');
    }
  }

  const removingAdminRole =
    existing.roleName === 'Administrator' &&
    existing.isActive &&
    (input.isActive === false || nextRoleName !== 'Administrator');
  if (removingAdminRole) {
    const activeAdmins = await employeesRepo.countActiveAdministrators();
    if (activeAdmins <= 1) {
      throw new BusinessRuleError('Cannot deactivate or demote the last active Administrator');
    }
  }

  const nextType = input.type ?? existing.type;
  const nextUsername = input.username ?? existing.username ?? undefined;
  let passwordHash: string | undefined;

  if (nextType === 'Login') {
    if (!nextUsername) {
      throw new ValidationError('Username is required when employee type is Login');
    }
    const existingLogin = await findLoginPasswordByEmployeeId(employeeId);
    if (!existingLogin && !input.password) {
      throw new ValidationError(
        'A password is required when promoting a NonLogin employee to Login',
      );
    }
    if (input.password) {
      passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
    }
  }

  const updated = await employeesRepo.updateEmployee({
    employeeId,
    roleId: nextRoleId,
    firstName: input.firstName ?? existing.firstName,
    lastName: input.lastName ?? existing.lastName,
    email: input.email !== undefined ? input.email : existing.email,
    hireDate: input.hireDate ?? existing.hireDate,
    salary: input.salary ?? existing.salary,
    isActive: input.isActive ?? existing.isActive,
    type: nextType,
    username: nextType === 'Login' ? nextUsername : undefined,
    passwordHash,
    removeLogin: existing.type === 'Login' && nextType === 'NonLogin',
    addresses: input.addresses,
    phones: input.phones,
  });

  if (input.imageUrl !== undefined) {
    await setEmployeeImage(employeeId, input.imageUrl);
  }
  const imageUrl =
    input.imageUrl !== undefined ? input.imageUrl : await getEmployeeImageUrl(employeeId);

  return {
    ...updated,
    imageUrl,
  };
}

export async function resetEmployeePassword(employeeId: number, input: ResetPasswordInput) {
  const existing = await employeesRepo.findEmployeeById(employeeId);
  if (!existing) {
    throw new NotFoundError('Employee not found');
  }
  if (existing.type !== 'Login') {
    throw new BusinessRuleError('Cannot reset password for a NonLogin employee');
  }
  const loginRow = await findLoginPasswordByEmployeeId(employeeId);
  if (!loginRow) {
    throw new BusinessRuleError('Employee does not have a LoginEmployee account');
  }
  const newHash = await bcrypt.hash(input.newPassword, BCRYPT_SALT_ROUNDS);
  await updatePasswordHash(employeeId, newHash);
}

export async function deactivateEmployee(employeeId: number, actor?: AuthUser) {
  if (actor && employeeId === actor.employeeId) {
    throw new BusinessRuleError('You cannot deactivate your own account');
  }
  const existing = await employeesRepo.findEmployeeById(employeeId);
  if (!existing) {
    throw new NotFoundError('Employee not found');
  }
  if (existing.roleName === 'Administrator' && existing.isActive) {
    const activeAdmins = await employeesRepo.countActiveAdministrators();
    if (activeAdmins <= 1) {
      throw new BusinessRuleError('Cannot deactivate the last active Administrator');
    }
  }
  await employeesRepo.softDeactivateEmployee(employeeId);
}

export async function deleteEmployeePermanent(employeeId: number, actor?: AuthUser) {
  if (actor && employeeId === actor.employeeId) {
    throw new BusinessRuleError('You cannot delete your own account');
  }
  const existing = await employeesRepo.findEmployeeById(employeeId);
  if (!existing) {
    throw new NotFoundError('Employee not found');
  }
  if (existing.roleName === 'Administrator' && existing.isActive) {
    const activeAdmins = await employeesRepo.countActiveAdministrators();
    if (activeAdmins <= 1) {
      throw new BusinessRuleError('Cannot delete the last active Administrator');
    }
  }
  await employeesRepo.deleteEmployeePermanent(employeeId);
}

export { changePassword };
