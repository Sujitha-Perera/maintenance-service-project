

## ER Diagram

```mermaid
erDiagram
    VEHICLE ||--o{ MAINTENANCE_RECORD : "has"
    TECHNICIAN ||--o{ MAINTENANCE_RECORD : "performs"
    MAINTENANCE_RECORD ||--o{ RECORD_PART : "contains"
    SERVICE_PART ||--o{ RECORD_PART : "used in"

    VEHICLE {
        int vehicle_id PK
        string vin UK
        string license_plate UK
        string make
        string model
        int year
        int odometer_km
        string status
    }

    TECHNICIAN {
        int technician_id PK
        string full_name
        string email UK
        string phone
        string specialization
        boolean is_active
    }

    SERVICE_PART {
        int part_id PK
        string part_number UK
        string name
        decimal unit_cost
        int stock_qty
    }

    MAINTENANCE_RECORD {
        int record_id PK
        int vehicle_id FK
        int technician_id FK "nullable after 002"
        date service_date
        string service_type
        text description
        int odometer_km
        decimal labor_hours
        string status
        decimal cost
        timestamp created_at
        timestamp updated_at
    }

    RECORD_PART {
        int record_id PK, FK
        int part_id PK, FK
        int quantity
        decimal unit_cost_at_service
    }
```

### Tables and columns

| Table                | Columns                                                                                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vehicle`            | `vehicle_id`, `vin`, `license_plate`, `make`, `model`, `year`, `odometer_km`, `status`                                                                                |
| `technician`         | `technician_id`, `full_name`, `email`, `phone`, `specialization`, `is_active`                                                                                         |
| `service_part`       | `part_id`, `part_number`, `name`, `unit_cost`, `stock_qty`                                                                                                            |
| `maintenance_record` | `record_id`, `vehicle_id`, `technician_id`, `service_date`, `service_type`, `description`, `odometer_km`, `labor_hours`, `status`, `cost`, `created_at`, `updated_at` |
| `record_part`        | `record_id`, `part_id`, `quantity`, `unit_cost_at_service`                                                                                                            |



## Design Justification

- **Normalization (3NF):** Vehicle, technician and part details live in their own tables. The many-to-many link between maintenance records and parts uses `record_part`. `unit_cost_at_service` preserves the price at the time of the job.
- **Indexing:** B-tree indexes cover `(vehicle_id, service_date)`, `technician_id`, `status` and `part_id`. Primary keys and unique columns are indexed automatically.
- **Concurrent reads and writes:** PostgreSQL MVCC allows readers and writers to proceed concurrently. Record operations use short parameterized queries.
- **Data safety and scaling:** Vehicle and technician foreign keys use `RESTRICT`; record-part rows cascade only when their maintenance record is deleted. `maintenance_record` could later be partitioned by `service_date`.

ema.sql` is a baseline derived from the prior README diagram, not a verified copy of your pgAdmin export.

## Setup

1. In pgAdmin, create `fleet_maintenance` and confirm its tables/columns match `001_schema.sql`. For integration tests, create a separate `fleet_maintenance_test` database.
2. From the API directory, copy `.env.example` to `.env`, then set your PostgreSQL host, port, username, password and database. `.env` is ignored by git; do not commit credentials.
3. Install dependencies and run migrations:

   ```powershell
   cd fleet-maintenance-api
   npm ci
   npm run migrate
   ```

4. Start the server:

   ```powershell
   npm start
   ```

   `npm run dev` starts nodemon. Startup checks PostgreSQL with `SELECT 1`, logs a successful connection before listening, and exits with a logged error if the database is unavailable. Health check: `GET http://localhost:3000/health`.

5. Run unit tests with `npm test` and lint with `npm run lint`. Integration tests use only `fleet_maintenance_test` and are opt-in locally:

   ```powershell
   $env:RUN_INTEGRATION_TESTS = "1"
   npm test
   ```

   Optionally set `TEST_DB_NAME` to another dedicated test database. The suite truncates `maintenance_record`; never point it at production data.

GitHub Actions runs on every push and pull request. The workflow at `.github/workflows/test.yml` starts a disposable PostgreSQL service, installs dependencies with `npm ci`, applies migrations, and runs the full unit/integration suite plus lint without requiring local credentials.

## Endpoints

All record endpoints use `/records`. `serviceType` and `vehicleId` are camelCase in JSON; their database equivalents are `service_type` and `vehicle_id`. VINs are validated and normalized to uppercase. Costs are JSON numbers.

| Method and path       | Request                                                                                   | Success                                            |
| --------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `POST /records`       | `{"vin":"1HGCM82633A004352","serviceType":"Oil change","cost":10.50,"date":"2026-01-02"}` | `201` with created record                          |
| `GET /records`        | Optional `?vin=...&serviceType=...`                                                       | `200` with matching array; no matches returns `[]` |
| `GET /records/:id`    | Positive integer ID                                                                       | `200` with record                                  |
| `PUT /records/:id`    | Full body: same four fields as POST                                                       | `200` with updated record                          |
| `PATCH /records/:id`  | Any non-empty subset of the four fields                                                   | `200` with updated record                          |
| `DELETE /records/:id` | Positive integer ID                                                                       | `204` with no body                                 |
| `GET /health`         | —                                                                                         | `200 {"status":"ok"}`                              |

Example record:

```json
{
  "id": 12,
  "vehicleId": 4,
  "vin": "1HGCM82633A004352",
  "technicianId": null,
  "serviceType": "Oil change",
  "cost": 10.5,
  "date": "2026-01-02",
  "description": null,
  "odometerKm": null,
  "laborHours": null,
  "status": "scheduled",
  "createdAt": "2026-01-02T10:00:00.000Z",
  "updatedAt": "2026-01-02T10:00:00.000Z"
}
```

`technicianId` may optionally be included in POST/PUT/PATCH; `null` unassigns a technician. A missing VIN in the vehicle table returns `404 VEHICLE_NOT_FOUND`. Duplicate vehicle/date/service-type entries return `409 CONFLICT`.

## Error format

Every error response uses this shape; `details` is an array and is empty when there are no field-specific details:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "vin",
        "message": "VIN must be 17 alphanumeric characters and cannot contain I, O, or Q"
      }
    ]
  }
}
```

Codes: `VALIDATION_ERROR` (400), `NOT_FOUND` (404), `VEHICLE_NOT_FOUND` (404), `CONFLICT` (409), `INTERNAL_ERROR` (500). Unexpected errors are logged server-side; stack traces and SQL are not returned.

## Folder structure

```text
fleet-maintenance-api/
  src/
    config/env.js
    db/pool.js
    db/migrate.js
    db/migrations/001_schema.sql
    db/migrations/002_api_alignment.sql
    routes/records.routes.js
    controllers/records.controller.js
    services/records.service.js
    repositories/records.repository.js
    validators/records.validator.js
    middlewares/errorHandler.js
    middlewares/notFound.js
    middlewares/validate.js
    utils/AppError.js
    app.js
    server.js
  tests/
    unit/
    integration/
  .env.example
  .gitignore
  package.json
```
