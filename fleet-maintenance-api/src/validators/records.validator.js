import { z } from "zod";

const vinSchema = z
  .string()
  .regex(
    /^[A-HJ-NPR-Z0-9]{17}$/i,
    "VIN must be 17 alphanumeric characters and cannot contain I, O, or Q",
  )
  .transform((value) => value.toUpperCase());

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Date must be a valid calendar date");

const serviceTypeSchema = z.string().trim().min(1).max(50);
const costSchema = z
  .number()
  .finite()
  .nonnegative()
  .max(99999999.99)
  .refine(
    (value) => Number(value.toFixed(2)) === value,
    "Cost must have at most 2 decimal places",
  );
const technicianIdSchema = z.number().int().positive().nullable().optional();

const createRecordSchema = z.object({
  vin: vinSchema,
  serviceType: serviceTypeSchema,
  cost: costSchema,
  date: dateSchema,
  technicianId: technicianIdSchema,
});

const updateRecordSchema = z.object({
  vin: vinSchema,
  serviceType: serviceTypeSchema,
  cost: costSchema,
  date: dateSchema,
  technicianId: technicianIdSchema,
});

const patchRecordSchema = z
  .object({
    vin: vinSchema.optional(),
    serviceType: serviceTypeSchema.optional(),
    cost: costSchema.optional(),
    date: dateSchema.optional(),
    technicianId: technicianIdSchema,
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    "At least one field must be provided",
  );

const listRecordsQuerySchema = z.object({
  vin: vinSchema.optional(),
  serviceType: serviceTypeSchema.optional(),
});

const recordIdParamsSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, "ID must be a positive integer")
    .transform(Number)
    .refine(Number.isSafeInteger, "ID must be a safe positive integer"),
});

export {
  createRecordSchema,
  listRecordsQuerySchema,
  patchRecordSchema,
  recordIdParamsSchema,
  updateRecordSchema,
};
