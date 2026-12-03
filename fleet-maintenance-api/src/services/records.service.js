import AppError from "../utils/AppError.js";
import * as repository from "../repositories/records.repository.js";

async function resolveVehicleId(vin) {
  const vehicle = await repository.findVehicleByVin(vin);
  if (!vehicle) {
    throw new AppError(
      404,
      "VEHICLE_NOT_FOUND",
      "No vehicle was found for the supplied VIN",
    );
  }
  return vehicle.vehicle_id;
}

/**
 * Creates a maintenance record after resolving its VIN to a vehicle.
 * @param {{vin: string, serviceType: string, cost: number, date: string, technicianId?: number|null}} input
 * @returns {Promise<object>}
 */
async function createRecord(input) {
  const vehicleId = await resolveVehicleId(input.vin);
  return repository.create({ ...input, vehicleId });
}

/**
 * Lists records matching the optional VIN and service type filters.
 * @param {{vin?: string, serviceType?: string}} filters
 * @returns {Promise<object[]>}
 */
async function listRecords(filters) {
  return repository.list(filters);
}

/**
 * Finds one record or returns a standard not-found error.
 * @param {number} id
 * @returns {Promise<object>}
 */
async function getRecord(id) {
  const record = await repository.findById(id);
  if (!record) {
    throw new AppError(404, "NOT_FOUND", "Maintenance record was not found");
  }
  return record;
}

async function updateRecord(id, input) {
  const existing = await repository.findById(id);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Maintenance record was not found");
  }

  const merged = { ...existing, ...input };
  const vehicleId = input.vin
    ? await resolveVehicleId(input.vin)
    : existing.vehicleId;
  const updated = await repository.update(id, {
    vehicleId,
    technicianId:
      input.technicianId === undefined
        ? existing.technicianId
        : input.technicianId,
    date: merged.date,
    serviceType: merged.serviceType,
    cost: merged.cost,
  });

  if (!updated) {
    throw new AppError(404, "NOT_FOUND", "Maintenance record was not found");
  }

  return updated;
}

/**
 * Replaces a maintenance record's API-managed fields.
 * @param {number} id
 * @param {object} input
 * @returns {Promise<object>}
 */
async function replaceRecord(id, input) {
  return updateRecord(id, input);
}

/**
 * Applies only the supplied fields to a maintenance record.
 * @param {number} id
 * @param {object} input
 * @returns {Promise<object>}
 */
async function patchRecord(id, input) {
  return updateRecord(id, input);
}

/**
 * Deletes a maintenance record or returns a not-found error.
 * @param {number} id
 * @returns {Promise<void>}
 */
async function deleteRecord(id) {
  const deleted = await repository.remove(id);
  if (!deleted) {
    throw new AppError(404, "NOT_FOUND", "Maintenance record was not found");
  }
}

export {
  createRecord,
  deleteRecord,
  getRecord,
  listRecords,
  patchRecord,
  replaceRecord,
};
