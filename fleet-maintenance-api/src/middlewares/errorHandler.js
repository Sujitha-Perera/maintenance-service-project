export default function errorHandler(error, _req, res, _next) {
  if (error.code === "23505") {
    return res.status(409).json({
      error: {
        code: "CONFLICT",
        message:
          "A maintenance record already exists for this vehicle, service type, and date",
        details: [],
      },
    });
  }

  if (error.status >= 500 || !error.status) {
    console.error(error);
  }

  const status = error.status || 500;
  const code =
    error.code || (status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR");
  const message =
    status >= 500
      ? "An unexpected error occurred"
      : status === 400 && !error.code
        ? "Request validation failed"
        : error.message;

  return res.status(status).json({
    error: {
      code,
      message,
      details: error.details || [],
    },
  });
}
