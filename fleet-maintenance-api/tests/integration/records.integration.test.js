import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "@jest/globals";

const integrationEnabled = process.env.RUN_INTEGRATION_TESTS === "1";

if (process.env.CI === "true" && !integrationEnabled) {
  throw new Error("CI must run integration tests with RUN_INTEGRATION_TESTS=1");
}

if (integrationEnabled) {
  process.env.DB_NAME = process.env.TEST_DB_NAME || "fleet_maintenance_test";
}

const { default: request } = await import("supertest");
const { default: app } = await import("../../src/app.js");
const { default: pool } = await import("../../src/db/pool.js");

const integrationDescribe = integrationEnabled ? describe : describe.skip;

integrationDescribe("records API (fleet_maintenance_test)", () => {
  let vehicleId;

  beforeAll(async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS vehicle (
        vehicle_id SERIAL PRIMARY KEY,
        vin VARCHAR(17) NOT NULL UNIQUE,
        license_plate VARCHAR(20) NOT NULL UNIQUE,
        make VARCHAR(100) NOT NULL,
        model VARCHAR(100) NOT NULL,
        year INTEGER NOT NULL,
        odometer_km INTEGER NOT NULL DEFAULT 0,
        status VARCHAR(30) NOT NULL
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS technician (
        technician_id SERIAL PRIMARY KEY,
        full_name VARCHAR(150) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        phone VARCHAR(30),
        specialization VARCHAR(100),
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS maintenance_record (
        record_id SERIAL PRIMARY KEY,
        vehicle_id INTEGER NOT NULL REFERENCES vehicle(vehicle_id) ON DELETE RESTRICT,
        technician_id INTEGER REFERENCES technician(technician_id) ON DELETE RESTRICT,
        service_date DATE NOT NULL,
        service_type VARCHAR(50) NOT NULL,
        description TEXT,
        odometer_km INTEGER,
        labor_hours NUMERIC(8, 2),
        status VARCHAR(30) NOT NULL,
        cost NUMERIC(10, 2) NOT NULL CHECK (cost >= 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT maintenance_record_vehicle_date_type_key
          UNIQUE (vehicle_id, service_date, service_type)
      )
    `);
    const result = await pool.query(
      `INSERT INTO vehicle (vin, license_plate, make, model, year, status)
       VALUES ('1HGCM82633A004352', 'TEST-001', 'Honda', 'Accord', 2020, 'active')
       ON CONFLICT (vin) DO UPDATE SET vin = EXCLUDED.vin
       RETURNING vehicle_id`,
    );
    vehicleId = result.rows[0].vehicle_id;
  });

  beforeEach(async () => {
    await pool.query("TRUNCATE maintenance_record RESTART IDENTITY CASCADE");
  });

  afterAll(async () => {
    if (vehicleId) {
      await pool.query("DELETE FROM vehicle WHERE vehicle_id = $1", [
        vehicleId,
      ]);
    }
    await pool.end();
  });

  test("creates records and returns numeric cost; validates, resolves VIN, and detects duplicates", async () => {
    const created = await request(app).post("/records").send({
      vin: "1hgcm82633a004352",
      serviceType: "Oil change",
      cost: 10.5,
      date: "2026-01-02",
    });
    expect(created.status).toBe(201);
    expect(created.body.cost).toBe(10.5);
    expect(created.body.vehicleId).toBe(vehicleId);

    const invalidVin = await request(app).post("/records").send({
      vin: "bad",
      serviceType: "Oil change",
      cost: 10,
      date: "2026-01-02",
    });
    expect(invalidVin.status).toBe(400);
    expect(invalidVin.body.error.code).toBe("VALIDATION_ERROR");

    const invalidCost = await request(app).post("/records").send({
      vin: "1HGCM82633A004352",
      serviceType: "Oil change",
      cost: -1,
      date: "2026-01-02",
    });
    expect(invalidCost.status).toBe(400);

    const unknownVin = await request(app).post("/records").send({
      vin: "1HGCM82633A00435A",
      serviceType: "Oil change",
      cost: 10,
      date: "2026-01-02",
    });
    expect(unknownVin.status).toBe(404);
    expect(unknownVin.body.error.code).toBe("VEHICLE_NOT_FOUND");

    const duplicate = await request(app).post("/records").send({
      vin: "1HGCM82633A004352",
      serviceType: "Oil change",
      cost: 15,
      date: "2026-01-02",
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("CONFLICT");
  });

  test("lists and filters records, including empty results", async () => {
    await request(app).post("/records").send({
      vin: "1HGCM82633A004352",
      serviceType: "Oil change",
      cost: 10,
      date: "2026-01-02",
    });

    expect((await request(app).get("/records")).body).toHaveLength(1);
    expect(
      (await request(app).get("/records?vin=1hgcm82633a004352")).body,
    ).toHaveLength(1);
    expect(
      (await request(app).get("/records?serviceType=Oil%20change")).body,
    ).toHaveLength(1);
    const empty = await request(app).get("/records?serviceType=Inspection");
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual([]);
  });

  test("gets by ID, updates with PUT/PATCH, and returns consistent errors", async () => {
    const created = await request(app).post("/records").send({
      vin: "1HGCM82633A004352",
      serviceType: "Oil change",
      cost: 10,
      date: "2026-01-02",
    });
    const id = created.body.id;
    const firstUpdatedAt = created.body.updatedAt;

    expect((await request(app).get(`/records/${id}`)).status).toBe(200);
    const invalidId = await request(app).get("/records/nope");
    expect(invalidId.status).toBe(400);
    expect(invalidId.body.error).toEqual(
      expect.objectContaining({
        code: "VALIDATION_ERROR",
        details: expect.any(Array),
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 5));
    const replaced = await request(app).put(`/records/${id}`).send({
      vin: "1HGCM82633A004352",
      serviceType: "Inspection",
      cost: 0,
      date: "2026-01-03",
    });
    expect(replaced.status).toBe(200);
    expect(new Date(replaced.body.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(firstUpdatedAt).getTime(),
    );

    await new Promise((resolve) => setTimeout(resolve, 5));
    const patched = await request(app)
      .patch(`/records/${id}`)
      .send({ cost: 12.25 });
    expect(patched.status).toBe(200);
    expect(patched.body.cost).toBe(12.25);
    expect(new Date(patched.body.updatedAt).getTime()).toBeGreaterThan(
      new Date(replaced.body.updatedAt).getTime(),
    );

    const missing = await request(app).get("/records/999999");
    expect(missing.status).toBe(404);
    expect(missing.body.error).toEqual(
      expect.objectContaining({
        code: "NOT_FOUND",
        details: expect.any(Array),
      }),
    );

    const missingPut = await request(app).put("/records/999999").send({
      vin: "1HGCM82633A004352",
      serviceType: "Inspection",
      cost: 0,
      date: "2026-01-03",
    });
    expect(missingPut.status).toBe(404);
    expect(missingPut.body.error).toEqual(
      expect.objectContaining({
        code: "NOT_FOUND",
        details: expect.any(Array),
      }),
    );

    const missingPatch = await request(app)
      .patch("/records/999999")
      .send({ cost: 1 });
    expect(missingPatch.status).toBe(404);
    expect(missingPatch.body.error).toEqual(
      expect.objectContaining({
        code: "NOT_FOUND",
        details: expect.any(Array),
      }),
    );
  });

  test("returns conflicts when PUT or PATCH would duplicate another record", async () => {
    const first = await request(app).post("/records").send({
      vin: "1HGCM82633A004352",
      serviceType: "Oil change",
      cost: 10,
      date: "2026-01-02",
    });
    const second = await request(app).post("/records").send({
      vin: "1HGCM82633A004352",
      serviceType: "Inspection",
      cost: 12,
      date: "2026-01-03",
    });

    const putConflict = await request(app)
      .put(`/records/${second.body.id}`)
      .send({
        vin: "1HGCM82633A004352",
        serviceType: "Oil change",
        cost: 10,
        date: "2026-01-02",
      });
    expect(putConflict.status).toBe(409);
    expect(putConflict.body.error).toEqual(
      expect.objectContaining({ code: "CONFLICT", details: expect.any(Array) }),
    );

    const patchConflict = await request(app)
      .patch(`/records/${second.body.id}`)
      .send({ serviceType: "Oil change", date: "2026-01-02" });
    expect(patchConflict.status).toBe(409);
    expect(patchConflict.body.error).toEqual(
      expect.objectContaining({ code: "CONFLICT", details: expect.any(Array) }),
    );
    expect(first.status).toBe(201);
  });

  test("deletes records and reports missing records; health responds", async () => {
    const created = await request(app).post("/records").send({
      vin: "1HGCM82633A004352",
      serviceType: "Oil change",
      cost: 10,
      date: "2026-01-02",
    });
    const id = created.body.id;

    expect((await request(app).delete(`/records/${id}`)).status).toBe(204);
    expect((await request(app).get(`/records/${id}`)).status).toBe(404);
    expect((await request(app).delete(`/records/${id}`)).status).toBe(404);
    expect((await request(app).get("/health")).body).toEqual({ status: "ok" });
  });
});
