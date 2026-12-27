'use strict';

const AppError = require('../utils/AppError');

/**
 * Validates request body/query/params using a Zod schema.
 */
function validate(schema, target = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const details = result.error.issues.map(i => ({
        field: i.path.join('.') || target,
        message: i.message
      }));
      return next(new AppError(400, 'Validation failed', 'VALIDATION_ERROR', details));
    }
    req[target] = result.data;
    return next();
  };
}

module.exports = validate;
