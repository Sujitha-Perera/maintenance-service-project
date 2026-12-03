DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'maintenance_record'
      AND column_name = 'cost'
  ) AND EXISTS (SELECT 1 FROM maintenance_record LIMIT 1) THEN
    RAISE EXCEPTION
      'Cannot add required cost without inventing legacy values. Add maintenance_record.cost as nullable, backfill it manually, or run this migration against an empty maintenance_record table.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'maintenance_record'
      AND column_name = 'cost'
  ) AND EXISTS (
    SELECT 1 FROM maintenance_record WHERE cost IS NULL
  ) THEN
    RAISE EXCEPTION
      'maintenance_record.cost contains NULL values. Backfill every existing record with its actual cost before applying this migration.';
  END IF;
END
$$;

ALTER TABLE maintenance_record
  ADD COLUMN IF NOT EXISTS cost NUMERIC(10, 2);

ALTER TABLE maintenance_record
  ALTER COLUMN cost SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'maintenance_record'::regclass
      AND conname = 'maintenance_record_cost_nonnegative'
  ) THEN
    ALTER TABLE maintenance_record
      ADD CONSTRAINT maintenance_record_cost_nonnegative CHECK (cost >= 0);
  END IF;
END
$$;

ALTER TABLE maintenance_record
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ALTER COLUMN technician_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'maintenance_record'::regclass
      AND conname = 'maintenance_record_vehicle_date_type_key'
  ) THEN
    ALTER TABLE maintenance_record
      ADD CONSTRAINT maintenance_record_vehicle_date_type_key
      UNIQUE (vehicle_id, service_date, service_type);
  END IF;
END
$$;
