import * as service from "../services/records.service.js";

export async function createRecord(req, res) {
  const record = await service.createRecord(req.validated.body);
  return res.status(201).json(record);
}

export async function listRecords(req, res) {
  const records = await service.listRecords(req.validated.query);
  return res.status(200).json(records);
}

export async function getRecord(req, res) {
  const record = await service.getRecord(req.validated.params.id);
  return res.status(200).json(record);
}

export async function replaceRecord(req, res) {
  const record = await service.replaceRecord(
    req.validated.params.id,
    req.validated.body,
  );
  return res.status(200).json(record);
}

export async function patchRecord(req, res) {
  const record = await service.patchRecord(
    req.validated.params.id,
    req.validated.body,
  );
  return res.status(200).json(record);
}

export async function deleteRecord(req, res) {
  await service.deleteRecord(req.validated.params.id);
  return res.status(204).send();
}
