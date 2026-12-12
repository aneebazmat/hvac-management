import { BusinessRuleError, NotFoundError } from '../../utils/appError';
import * as warehousesRepo from './warehouses.repository';
import type {
  CreateWarehouseInput,
  UpdateWarehouseInput,
  WarehouseListQuery,
} from './warehouses.schema';

export async function listWarehouses(query: WarehouseListQuery) {
  return warehousesRepo.listWarehouses(query);
}

export async function getWarehouseById(warehouseId: number) {
  const warehouse = await warehousesRepo.findWarehouseById(warehouseId);
  if (!warehouse) throw new NotFoundError('Warehouse not found');
  return warehouse;
}

export async function createWarehouse(input: CreateWarehouseInput) {
  return warehousesRepo.createWarehouse(input);
}

async function ensureNoPositiveInventory(warehouseId: number) {
  const totalQty = await warehousesRepo.getWarehouseTotalStock(warehouseId);
  if (totalQty > 0) {
    throw new BusinessRuleError(
      `Cannot deactivate warehouse while it still holds ${totalQty} unit(s) in inventory. Transfer or adjust stock to 0 first.`,
    );
  }
}

export async function updateWarehouse(warehouseId: number, input: UpdateWarehouseInput) {
  const existing = await getWarehouseById(warehouseId);
  if (existing.isActive && input.isActive === false) {
    await ensureNoPositiveInventory(warehouseId);
  }
  return warehousesRepo.updateWarehouse(warehouseId, input, existing);
}

export async function deactivateWarehouse(warehouseId: number) {
  const existing = await getWarehouseById(warehouseId);
  await ensureNoPositiveInventory(warehouseId);
  return warehousesRepo.updateWarehouse(warehouseId, { isActive: false }, existing);
}

export async function deleteWarehousePermanent(warehouseId: number) {
  await getWarehouseById(warehouseId);
  await warehousesRepo.deleteWarehousePermanent(warehouseId);
}
