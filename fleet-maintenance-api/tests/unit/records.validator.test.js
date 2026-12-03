import { describe, expect, test } from "@jest/globals";
import {
  createRecordSchema,
  patchRecordSchema,
} from "../../src/validators/records.validator.js";

const validInput = {
  vin: "1HGCM82633A004352",
  serviceType: "Oil change",
  cost: 10.5,
  date: "2026-01-02",
};

describe("record validation", () => {
  test.each([
    ["valid VIN", "1HGCM82633A004352", true],
    ["16-character VIN", "1HGCM82633A00435", false],
    ["18-character VIN", "1HGCM82633A00435299", false],
    ["symbols", "1HGCM82633A00435-", false],
    ["I character", "1HGCM82633A00435I", false],
    ["O character", "1HGCM82633A00435O", false],
    ["Q character", "1HGCM82633A00435Q", false],
  ])("validates %s", (_description, vin, expected) => {
    expect(createRecordSchema.safeParse({ ...validInput, vin }).success).toBe(
      expected,
    );
  });

  test("normalizes VIN to uppercase", () => {
    const result = createRecordSchema.safeParse({
      ...validInput,
      vin: "1hgcm82633a004352",
    });
    expect(result.success).toBe(true);
    expect(result.data.vin).toBe("1HGCM82633A004352");
  });

  test.each([
    ["negative", -1, false],
    ["three decimal places", 10.501, false],
    ["text", "10.50", false],
    ["zero", 0, true],
    ["two decimal places", 10.5, true],
  ])("validates cost: %s", (_description, cost, expected) => {
    expect(createRecordSchema.safeParse({ ...validInput, cost }).success).toBe(
      expected,
    );
  });

  test("requires at least one PATCH field", () => {
    expect(patchRecordSchema.safeParse({}).success).toBe(false);
  });
});
