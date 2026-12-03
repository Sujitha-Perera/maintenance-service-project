import pool from "../db/pool.js";

const recordColumns = `
  mr.record_id AS id,
  mr.vehicle_id AS "vehicleId",
  UPPER(v.vin) AS vin,
  mr.technician_id AS "technicianId",
  mr.service_type AS "serviceType",
  mr.cost,
  mr.service_date AS date,
  mr.description,
  mr.odometer_km AS "odometerKm",
  mr.labor_hours AS "laborHours",
  mr.status,
  mr.created_at AS "createdAt",
  mr.updated_at AS "updatedAt"
`;

function mapRecord(row) {
  if (!row) {
    return null;
  }

  return {
    ...row,
    cost: Number(row.cost),
    laborHours: row.laborHours === null ? null : Number(row.laborHours),
  };
}

export async function findVehicleByVin(vin) {
  const result = await pool.query(
    "SELECT vehicle_id FROM vehicle WHERE UPPER(vin) = $1",
    [vin],
  );
  return result.rows[0] || null;
}

export async function create(record) {
  const result = await pool.query(
    `INSERT INTO maintenance_record
       (vehicle_id, technician_id, service_date, service_type, cost, status)
     VALUES ($1, $2, $3, $4, $5, 'scheduled')
     RETURNING record_id`,
    [
      record.vehicleId,
      record.technicianId || null,
      record.date,
      record.serviceType,
      record.cost,
    ],
  );
  return findById(result.rows[0].record_id);
}

export async function list(filters) {
  const result = await pool.query(
    `SELECT ${recordColumns}
     FROM maintenance_record mr
     JOIN vehicle v ON v.vehicle_id = mr.vehicle_id
     WHERE ($1::text IS NULL OR UPPER(v.vin) = $1)
       AND ($2::text IS NULL OR mr.service_type = $2)
     ORDER BY mr.service_date DESC, mr.record_id DESC`,
    [filters.vin || null, filters.serviceType || null],
  );
  return result.rows.map(mapRecord);
}

export async function findById(id) {
  const result = await pool.query(
    `SELECT ${recordColumns}
     FROM maintenance_record mr
     JOIN vehicle v ON v.vehicle_id = mr.vehicle_id
     WHERE mr.record_id = $1`,
    [id],
  );
  return mapRecord(result.rows[0]);
}

export async function update(id, record) {
  const result = await pool.query(
    `UPDATE maintenance_record
     SET vehicle_id = $1,
         technician_id = $2,
         service_date = $3,
         service_type = $4,
         cost = $5,
         updated_at = now()
     WHERE record_id = $6
     RETURNING record_id`,
    [
      record.vehicleId,
      record.technicianId === undefined ? null : record.technicianId,
      record.date,
      record.serviceType,
      record.cost,
      id,
    ],
  );
  return result.rowCount ? findById(result.rows[0].record_id) : null;
}

export async function remove(id) {
  const result = await pool.query(
    "DELETE FROM maintenance_record WHERE record_id = $1",
    [id],
  );
  return result.rowCount > 0;
}
