CREATE TABLE IF NOT EXISTS vehicle (
  vehicle_id SERIAL PRIMARY KEY,
  vin VARCHAR(17) NOT NULL UNIQUE,
  license_plate VARCHAR(20) NOT NULL UNIQUE,
  make VARCHAR(100) NOT NULL,
  model VARCHAR(100) NOT NULL,
  year INTEGER NOT NULL,
  odometer_km INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL
);

CREATE TABLE IF NOT EXISTS technician (
  technician_id SERIAL PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(30),
  specialization VARCHAR(100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS service_part (
  part_id SERIAL PRIMARY KEY,
  part_number VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  unit_cost NUMERIC(10, 2) NOT NULL,
  stock_qty INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS maintenance_record (
  record_id SERIAL PRIMARY KEY,
  vehicle_id INTEGER NOT NULL REFERENCES vehicle(vehicle_id) ON DELETE RESTRICT,
  technician_id INTEGER NOT NULL REFERENCES technician(technician_id) ON DELETE RESTRICT,
  service_date DATE NOT NULL,
  service_type VARCHAR(50) NOT NULL,
  description TEXT,
  odometer_km INTEGER,
  labor_hours NUMERIC(8, 2),
  status VARCHAR(30) NOT NULL
);

CREATE TABLE IF NOT EXISTS record_part (
  record_id INTEGER NOT NULL REFERENCES maintenance_record(record_id) ON DELETE CASCADE,
  part_id INTEGER NOT NULL REFERENCES service_part(part_id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL,
  unit_cost_at_service NUMERIC(10, 2) NOT NULL,
  PRIMARY KEY (record_id, part_id)
);

CREATE INDEX IF NOT EXISTS idx_maintenance_record_vehicle_service_date
  ON maintenance_record (vehicle_id, service_date);
CREATE INDEX IF NOT EXISTS idx_maintenance_record_technician
  ON maintenance_record (technician_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_record_status
  ON maintenance_record (status);
CREATE INDEX IF NOT EXISTS idx_record_part_part
  ON record_part (part_id);
