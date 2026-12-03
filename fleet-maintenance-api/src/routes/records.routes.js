import express from "express";
import * as controller from "../controllers/records.controller.js";
import validate from "../middlewares/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  createRecordSchema,
  listRecordsQuerySchema,
  patchRecordSchema,
  recordIdParamsSchema,
  updateRecordSchema,
} from "../validators/records.validator.js";

const router = express.Router();

router.post(
  "/",
  validate({ body: createRecordSchema }),
  asyncHandler(controller.createRecord),
);
router.get(
  "/",
  validate({ query: listRecordsQuerySchema }),
  asyncHandler(controller.listRecords),
);
router.get(
  "/:id",
  validate({ params: recordIdParamsSchema }),
  asyncHandler(controller.getRecord),
);
router.put(
  "/:id",
  validate({ params: recordIdParamsSchema, body: updateRecordSchema }),
  asyncHandler(controller.replaceRecord),
);
router.patch(
  "/:id",
  validate({ params: recordIdParamsSchema, body: patchRecordSchema }),
  asyncHandler(controller.patchRecord),
);
router.delete(
  "/:id",
  validate({ params: recordIdParamsSchema }),
  asyncHandler(controller.deleteRecord),
);

export default router;
