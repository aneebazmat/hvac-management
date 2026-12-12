import { ConflictError, ForbiddenError, NotFoundError } from '../../utils/appError';
import type { AuthUser } from '../../types/api.types';
import * as customersRepo from './customers.repository';
import type {
  CreateCustomerInput,
  CustomerListQuery,
  UpdateCustomerInput,
} from './customers.schema';

export async function listCustomers(query: CustomerListQuery, actor?: AuthUser) {
  const technicianId = actor?.role === 'Technician' ? actor.employeeId : undefined;
  return customersRepo.listCustomers(query, technicianId);
}

export async function getCustomerById(customerId: number, actor?: AuthUser) {
  if (actor?.role === 'Technician') {
    const allowed = await customersRepo.isCustomerAssignedToTechnician(customerId, actor.employeeId);
    if (!allowed) {
      throw new ForbiddenError('Technicians can only view customers from their own assigned jobs');
    }
  }
  const customer = await customersRepo.findCustomerById(customerId);
  if (!customer) throw new NotFoundError('Customer not found');
  return customer;
}

export async function createCustomer(input: CreateCustomerInput) {
  return customersRepo.createCustomer(input);
}

export async function updateCustomer(customerId: number, input: UpdateCustomerInput) {
  const existing = await getCustomerById(customerId);

  if (existing.type === 'Wholesale' && input.type === 'Retail') {
    const hasWholesale = await customersRepo.hasWholeSaleRow(customerId);
    if (hasWholesale && !input.confirmRemoveWholesaleDetails) {
      throw new ConflictError(
        'Changing this Wholesale customer to Retail will remove their business details. Confirm with confirmRemoveWholesaleDetails=true to proceed.',
        'WHOLESALE_DOWNGRADE_CONFIRM_REQUIRED',
      );
    }
  }

  return customersRepo.updateCustomer(customerId, input);
}

export async function deactivateCustomer(customerId: number) {
  await getCustomerById(customerId);
  await customersRepo.deactivateCustomer(customerId);
}

export async function deleteCustomerPermanent(customerId: number) {
  await getCustomerById(customerId);
  await customersRepo.deleteCustomerPermanent(customerId);
}
