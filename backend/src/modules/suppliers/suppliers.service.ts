import { NotFoundError } from '../../utils/appError';
import * as suppliersRepo from './suppliers.repository';
import type {
  CreateSupplierInput,
  SupplierListQuery,
  UpdateSupplierInput,
} from './suppliers.schema';

export async function listSuppliers(query: SupplierListQuery) {
  return suppliersRepo.listSuppliers(query);
}

export async function getSupplierById(supplierId: number) {
  const supplier = await suppliersRepo.findSupplierById(supplierId);
  if (!supplier) throw new NotFoundError('Supplier not found');
  return supplier;
}

export async function createSupplier(input: CreateSupplierInput) {
  return suppliersRepo.createSupplier(input);
}

export async function updateSupplier(supplierId: number, input: UpdateSupplierInput) {
  const existing = await getSupplierById(supplierId);
  return suppliersRepo.updateSupplier(supplierId, input, existing);
}

export async function deactivateSupplier(supplierId: number) {
  const existing = await getSupplierById(supplierId);
  return suppliersRepo.updateSupplier(supplierId, { isActive: false }, existing);
}

export async function deleteSupplierPermanent(supplierId: number) {
  await getSupplierById(supplierId);
  await suppliersRepo.deleteSupplierPermanent(supplierId);
}
