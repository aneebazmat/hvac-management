import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../utils/appError';
import type { AuthUser } from '../../types/api.types';
import { buildPaginationMeta, type PaginationMeta } from '../../utils/pagination';
import { resolveResponsibleEmployeeId } from '../inventory/inventory.helper';
import * as repo from './services.repository';
import type {
  AssignmentStatus,
  AssignTechniciansInput,
  CancelServiceOrderInput,
  CreateServiceOrderInput,
  ReassignAssignmentInput,
  RecordServicePaymentInput,
  ServiceOrderListQuery,
  ServiceOrderStatus,
  ServicePaymentMethod,
  ServiceTypeListQuery,
  UpdateAssignmentStatusInput,
  UpdateServiceOrderInput,
  UpdateServiceTypeInput,
} from './services.schema';

export interface ServiceTypeDto {
  serviceTypeId: number;
  serviceName: string;
  description: string | null;
  defaultCharges: number;
  isActive: boolean;
}

export interface ServiceOrderDto {
  serviceOrderId: number;
  customerId: number;
  customerName: string;
  customerPhone: string | null;
  serviceTypeId: number;
  serviceName: string;
  productUnitId: number | null;
  unitSerialNumber: string | null;
  unitProductName: string | null;
  createdByEmployeeId: number | null;
  createdByName: string | null;
  orderDate: Date;
  scheduleDate: Date | null;
  serviceAddress: string;
  status: ServiceOrderStatus;
  serviceCharges: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: repo.ComputedPaymentStatus;
  assignedTeam: string | null;
  activeAssignmentCount: number;
  problemDescription: string | null;
  completionNotes: string | null;
  warrantyExpiryDate: Date | null;
}

export interface ServiceAssignmentDto {
  serviceAssignmentId: number;
  serviceOrderId: number;
  employeeId: number;
  technicianName: string;
  assignedDate: Date;
  completionDate: Date | null;
  assignmentStatus: AssignmentStatus;
  remarks: string | null;
}

export interface ServicePaymentDto {
  paymentId: number;
  serviceOrderId: number;
  amount: number;
  paymentMethod: ServicePaymentMethod;
  paymentDirection: string;
  paymentDate: Date;
  employeeResponsibleId: number;
  employeeName: string;
  referenceNumber: string | null;
}

export interface ServiceOrderDetailDto extends ServiceOrderDto {
  assignments: ServiceAssignmentDto[];
  payments: ServicePaymentDto[];
}

export interface TechnicianWorkloadDto {
  employeeId: number;
  technicianName: string;
  isActive: boolean;
  assignedCount: number;
  inProgressCount: number;
  completedCount: number;
}

function mapServiceType(row: repo.ServiceTypeRow): ServiceTypeDto {
  return {
    serviceTypeId: row.ServiceTypeId,
    serviceName: row.ServiceName,
    description: row.Description,
    defaultCharges: Number(row.DefaultCharges),
    isActive: Boolean(row.IsActive),
  };
}

function mapOrderHeader(row: repo.ServiceOrderHeaderRow): ServiceOrderDto {
  return {
    serviceOrderId: row.ServiceOrderId,
    customerId: row.CustomerId,
    customerName: row.CustomerName,
    customerPhone: row.CustomerPhone,
    serviceTypeId: row.ServiceTypeId,
    serviceName: row.ServiceName,
    productUnitId: row.ProductUnitId,
    unitSerialNumber: row.UnitSerialNumber,
    unitProductName: row.UnitProductName,
    createdByEmployeeId: row.CreatedByEmployeeId,
    createdByName: row.CreatedByName,
    orderDate: row.OrderDate,
    scheduleDate: row.ScheduleDate,
    serviceAddress: row.ServiceAddress,
    status: row.Status,
    serviceCharges: Number(row.ServiceCharges),
    paidAmount: Number(row.PaidAmount),
    dueAmount: Number(row.DueAmount),
    paymentStatus: row.PaymentStatus,
    assignedTeam: row.AssignedTeam,
    activeAssignmentCount: row.ActiveAssignmentCount,
    problemDescription: row.ProblemDescription,
    completionNotes: row.CompletionNotes,
    warrantyExpiryDate: row.WarrantyExpiryDate,
  };
}

export async function listServiceTypes(filters: ServiceTypeListQuery): Promise<ServiceTypeDto[]> {
  const rows = await repo.listServiceTypes(filters);
  return rows.map(mapServiceType);
}

export async function updateServiceType(
  id: number,
  input: UpdateServiceTypeInput,
): Promise<ServiceTypeDto> {
  const existing = await repo.findServiceTypeById(id);
  if (!existing) {
    throw new NotFoundError(`ServiceType ${id} not found`);
  }
  const updated = await repo.updateServiceType(id, input);
  if (!updated) {
    throw new NotFoundError(`ServiceType ${id} not found`);
  }
  return mapServiceType(updated);
}

export async function listServiceOrders(
  filters: ServiceOrderListQuery,
  actor?: AuthUser,
): Promise<{ items: ServiceOrderDto[]; pagination: PaginationMeta }> {
  const effectiveFilters =
    actor?.role === 'Technician' ? { ...filters, technicianId: actor.employeeId } : filters;
  const { items, total } = await repo.listServiceOrders(effectiveFilters);
  return {
    items: items.map(mapOrderHeader),
    pagination: buildPaginationMeta(filters.page, filters.pageSize, total),
  };
}

export async function getServiceOrderById(
  id: number,
  actor?: AuthUser,
): Promise<ServiceOrderDetailDto> {
  const header = await repo.findServiceOrderById(id);
  if (!header) {
    throw new NotFoundError(`ServiceOrder ${id} not found`);
  }

  const [assignments, payments] = await Promise.all([
    repo.listAssignmentsForOrder(id),
    repo.listPaymentsForOrder(id),
  ]);

  if (actor?.role === 'Technician') {
    const isAssigned = assignments.some((a) => a.EmployeeId === actor.employeeId);
    if (!isAssigned) {
      throw new ForbiddenError('Technicians can only view their own assigned service orders');
    }
  }

  return {
    ...mapOrderHeader(header),
    assignments: assignments.map((a) => ({
      serviceAssignmentId: a.ServiceAssignmentId,
      serviceOrderId: a.ServiceOrderId,
      employeeId: a.EmployeeId,
      technicianName: a.TechnicianName,
      assignedDate: a.AssignedDate,
      completionDate: a.CompletionDate,
      assignmentStatus: a.AssignmentStatus,
      remarks: a.Remarks,
    })),
    payments:
      actor?.role === 'Technician'
        ? []
        : payments.map((p) => ({
            paymentId: p.PaymentId,
            serviceOrderId: p.ServiceOrderId,
            amount: Number(p.Amount),
            paymentMethod: p.PaymentMethod,
            paymentDirection: p.PaymentDirection,
            paymentDate: p.PaymentDate,
            employeeResponsibleId: p.EmployeeResponsibleId,
            employeeName: p.EmployeeName,
            referenceNumber: p.ReferenceNumber,
          })),
  };
}

/**
 * Validates ScheduleDate against the order's calendar day and clamps same-day
 * date-only inputs to OrderDate so SQL Server CK_ServiceOrder_Dates succeeds.
 */
function normalizeScheduleDate(rawDate: string | null | undefined, orderDate: Date): Date | null {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  const orderDayStart = new Date(orderDate);
  orderDayStart.setUTCHours(0, 0, 0, 0);
  if (parsed < orderDayStart) {
    throw new ValidationError('ScheduleDate cannot be earlier than OrderDate.');
  }
  return parsed < orderDate ? new Date(orderDate) : parsed;
}

export async function createServiceOrder(
  input: CreateServiceOrderInput,
  authenticatedEmployeeId?: number | null,
): Promise<ServiceOrderDetailDto> {
  const [customer, serviceType] = await Promise.all([
    repo.checkCustomerExists(input.customerId),
    repo.findServiceTypeById(input.serviceTypeId),
  ]);

  if (!customer) throw new NotFoundError(`Customer ${input.customerId} not found`);
  if (!customer.IsActive) {
    throw new BusinessRuleError('Cannot create service order for an inactive customer.');
  }

  if (!serviceType) throw new NotFoundError(`ServiceType ${input.serviceTypeId} not found`);
  if (!serviceType.IsActive) {
    throw new BusinessRuleError(`ServiceType "${serviceType.ServiceName}" is inactive.`);
  }

  if (input.productUnitId) {
    const unit = await repo.checkProductUnitExists(input.productUnitId);
    if (!unit) throw new NotFoundError(`ProductUnit ${input.productUnitId} not found`);
  }

  const orderDate = new Date();
  const scheduleDate = normalizeScheduleDate(input.scheduleDate, orderDate);

  let createdByEmployeeId: number | null = input.createdByEmployeeId ?? authenticatedEmployeeId ?? null;
  if (!createdByEmployeeId) {
    try {
      createdByEmployeeId = await resolveResponsibleEmployeeId(null, null, [
        'Sales Staff',
        'Manager',
        'Administrator',
      ]);
    } catch {
      // ServiceOrder.CreatedByEmployeeId is nullable in SQL DDL
      createdByEmployeeId = null;
    }
  }

  const charges =
    input.serviceCharges !== undefined
      ? input.serviceCharges
      : Number(serviceType.DefaultCharges);

  const serviceOrderId = await repo.createServiceOrder({
    customerId: input.customerId,
    serviceTypeId: input.serviceTypeId,
    productUnitId: input.productUnitId ?? null,
    createdByEmployeeId,
    orderDate,
    scheduleDate,
    serviceAddress: input.serviceAddress,
    serviceCharges: charges,
    problemDescription: input.problemDescription?.trim() ? input.problemDescription.trim() : null,
  });

  return getServiceOrderById(serviceOrderId);
}

export async function updateServiceOrder(
  id: number,
  input: UpdateServiceOrderInput,
): Promise<ServiceOrderDetailDto> {
  const existing = await repo.findServiceOrderById(id);
  if (!existing) {
    throw new NotFoundError(`ServiceOrder ${id} not found`);
  }
  if (existing.Status === 'Completed' || existing.Status === 'Cancelled') {
    throw new ConflictError(`Cannot edit a service order in "${existing.Status}" status.`);
  }

  const serviceType = await repo.findServiceTypeById(input.serviceTypeId);
  if (!serviceType || !serviceType.IsActive) {
    throw new BusinessRuleError('Selected ServiceType does not exist or is inactive.');
  }

  if (input.productUnitId) {
    const unit = await repo.checkProductUnitExists(input.productUnitId);
    if (!unit) throw new NotFoundError(`ProductUnit ${input.productUnitId} not found`);
  }

  const scheduleDate = normalizeScheduleDate(input.scheduleDate, new Date(existing.OrderDate));

  await repo.updateServiceOrder(id, {
    serviceTypeId: input.serviceTypeId,
    productUnitId: input.productUnitId ?? null,
    scheduleDate,
    serviceAddress: input.serviceAddress,
    serviceCharges: input.serviceCharges,
    problemDescription: input.problemDescription?.trim() ? input.problemDescription.trim() : null,
  });

  return getServiceOrderById(id);
}

export async function assignTechnicians(
  serviceOrderId: number,
  input: AssignTechniciansInput,
): Promise<ServiceOrderDetailDto> {
  await repo.callSpAssignTechnician({
    serviceOrderId,
    technicianIdsJson: JSON.stringify(input.technicianIds),
    remarks: input.remarks?.trim() ? input.remarks.trim() : null,
  });

  return getServiceOrderById(serviceOrderId);
}

export async function cancelServiceOrder(
  serviceOrderId: number,
  input: CancelServiceOrderInput,
): Promise<ServiceOrderDetailDto> {
  try {
    await repo.cancelServiceOrderTx(
      serviceOrderId,
      input.reason?.trim() ? input.reason.trim() : null,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'NOT_FOUND') throw new NotFoundError(`ServiceOrder ${serviceOrderId} not found`);
    if (msg === 'INVALID_STATE') {
      throw new ConflictError('Cannot cancel a Completed or already Cancelled service order.');
    }
    if (msg === 'HAS_PAYMENTS') {
      throw new BusinessRuleError('Cannot cancel a service order that already has recorded payments.');
    }
    throw err;
  }

  return getServiceOrderById(serviceOrderId);
}

export async function reassignAssignment(
  assignmentId: number,
  input: ReassignAssignmentInput,
): Promise<ServiceOrderDetailDto> {
  try {
    const res = await repo.reassignAssignmentTx({
      assignmentId,
      newTechnicianId: input.newTechnicianId,
      remarks: input.remarks?.trim() ? input.remarks.trim() : null,
    });
    return getServiceOrderById(res.serviceOrderId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'ASSIGNMENT_NOT_FOUND') {
      throw new NotFoundError(`ServiceAssignment ${assignmentId} not found`);
    }
    if (msg === 'ORDER_CLOSED') {
      throw new ConflictError('Cannot reassign a Completed or Cancelled service order.');
    }
    if (msg === 'INVALID_ASSIGNMENT_STATUS') {
      throw new ConflictError('Only Assigned or InProgress assignments can be reassigned.');
    }
    if (msg === 'INVALID_TECHNICIAN') {
      throw new BusinessRuleError(
        'Selected employee must be an active user with the Technician role.',
      );
    }
    if (msg === 'ALREADY_ASSIGNED') {
      throw new ConflictError('Selected technician is already actively assigned to this order.');
    }
    throw err;
  }
}

export async function updateAssignmentStatus(
  assignmentId: number,
  input: UpdateAssignmentStatusInput,
  actor?: AuthUser,
): Promise<ServiceOrderDetailDto> {
  try {
    const res = await repo.updateAssignmentStatusTx({
      assignmentId,
      targetStatus: input.status,
      completionNotes: input.completionNotes ?? undefined,
      finalServiceCharges: input.finalServiceCharges,
      warrantyExpiryDate: input.warrantyExpiryDate ? new Date(input.warrantyExpiryDate) : null,
      remarks: input.remarks ?? null,
      requiredEmployeeId: actor?.role === 'Technician' ? actor.employeeId : undefined,
    });
    return getServiceOrderById(res.serviceOrderId, actor);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'FORBIDDEN_ASSIGNMENT') {
      throw new ForbiddenError('Technicians can only update their own assigned jobs');
    }
    if (msg === 'ASSIGNMENT_NOT_FOUND') {
      throw new NotFoundError(`ServiceAssignment ${assignmentId} not found`);
    }
    if (msg === 'ORDER_CLOSED') {
      throw new ConflictError('Cannot change assignment status on a Completed or Cancelled order.');
    }
    if (msg === 'INVALID_WORKFLOW_TRANSITION') {
      throw new ConflictError(
        `Invalid workflow status transition to "${input.status}". Follow Assigned -> InProgress -> Completed.`,
      );
    }
    if (msg === 'COMPLETION_NOTES_REQUIRED') {
      throw new ConflictError(
        'CompletionNotes are required before completing the final active technician assignment.',
      );
    }
    throw err;
  }
}

export async function recordServicePayment(
  serviceOrderId: number,
  input: RecordServicePaymentInput,
  authenticatedEmployeeId?: number | null,
): Promise<{
  payment: {
    paymentId: number;
    amount: number;
    paidAmount: number;
    dueAmount: number;
    paymentStatus: repo.ComputedPaymentStatus;
    paymentDate: Date;
  };
  serviceOrder: ServiceOrderDetailDto;
}> {
  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['Sales Staff', 'Manager', 'Administrator'],
  );

  const spResult = await repo.callSpRecordServicePayment({
    serviceOrderId,
    amount: input.amount,
    paymentMethod: input.paymentMethod,
    employeeResponsibleId,
    paymentDate: input.paymentDate ? new Date(input.paymentDate) : null,
    referenceNumber: input.referenceNumber?.trim() ? input.referenceNumber.trim() : null,
  });

  const serviceOrder = await getServiceOrderById(serviceOrderId);

  return {
    payment: {
      paymentId: spResult.PaymentId,
      amount: Number(spResult.Amount),
      paidAmount: Number(spResult.PaidAmount),
      dueAmount: Number(spResult.DueAmount),
      paymentStatus: spResult.ComputedStatus,
      paymentDate: spResult.PaymentDate,
    },
    serviceOrder,
  };
}

export async function listTechnicianWorkloads(): Promise<TechnicianWorkloadDto[]> {
  const rows = await repo.listTechnicianWorkloads();
  return rows.map((r) => ({
    employeeId: r.EmployeeId,
    technicianName: r.TechnicianName,
    isActive: Boolean(r.IsActive),
    assignedCount: r.AssignedCount,
    inProgressCount: r.InProgressCount,
    completedCount: r.CompletedCount,
  }));
}

export async function deleteServiceOrder(id: number): Promise<void> {
  try {
    await repo.deleteServiceOrderTx(id);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === 'NOT_FOUND') throw new NotFoundError(`ServiceOrder ${id} not found`);
      if (err.message === 'INVALID_STATE') {
        throw new ConflictError(
          'Only Pending or Cancelled service orders can be deleted. Cancel open orders first.',
        );
      }
      if (err.message === 'HAS_PAYMENTS') {
        throw new ConflictError('Cannot delete a service order with recorded payments.');
      }
    }
    throw err;
  }
}
