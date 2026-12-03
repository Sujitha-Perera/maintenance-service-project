import AppError from "../utils/AppError.js";

function formatIssues(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));
}

function validate(schemas) {
  return function validateRequest(req, _res, next) {
    const targets = ["body", "params", "query"];
    req.validated = {};

    for (const target of targets) {
      if (!schemas[target]) {
        continue;
      }

      const result = schemas[target].safeParse(req[target]);
      if (!result.success) {
        return next(
          new AppError(
            400,
            "VALIDATION_ERROR",
            "Request validation failed",
            formatIssues(result.error),
          ),
        );
      }

      req.validated[target] = result.data;
    }

    return next();
  };
}

export default validate;
