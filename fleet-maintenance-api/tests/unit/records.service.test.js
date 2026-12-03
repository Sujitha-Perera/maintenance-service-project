import { beforeEach, describe, expect, jest, test } from "@jest/globals";

jest.unstable_mockModule(
  "../../src/repositories/records.repository.js",
  () => ({
    create: jest.fn(),
    findById: jest.fn(),
    findVehicleByVin: jest.fn(),
    list: jest.fn(),
    remove: jest.fn(),
    update: jest.fn(),
  }),
);

const repository = await import("../../src/repositories/records.repository.js");
const service = await import("../../src/services/records.service.js");
const { default: errorHandler } =
  await import("../../src/middlewares/errorHandler.js");

describe("records service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("maps an unknown VIN to VEHICLE_NOT_FOUND", async () => {
    repository.findVehicleByVin.mockResolvedValue(null);
    await expect(
      service.createRecord({
        vin: "1HGCM82633A004352",
        serviceType: "Oil change",
        cost: 10.5,
        date: "2026-01-02",
      }),
    ).rejects.toMatchObject({ status: 404, code: "VEHICLE_NOT_FOUND" });
  });

  test("maps PostgreSQL unique violations centrally to CONFLICT", () => {
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    errorHandler({ code: "23505" }, {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: "CONFLICT",
        message:
          "A maintenance record already exists for this vehicle, service type, and date",
        details: [],
      },
    });
  });
});
