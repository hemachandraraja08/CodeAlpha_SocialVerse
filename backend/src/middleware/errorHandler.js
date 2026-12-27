'use strict';

const multer = require('multer');
const config = require('../config/env');
const AppError = require('../utils/AppError');

function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? `File too large. Maximum size is ${Math.round(config.maxUploadSizeBytes / (1024 * 1024))} MB.`
      : err.message;
    return res.status(400).json({
      error: { code: 'UPLOAD_ERROR', message }
    });
  }

  const status = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = status >= 500 && config.isProd
    ? 'An unexpected server error occurred.'
    : err.message || 'Internal Server Error';

  if (status >= 500 && !config.isProd) {
    console.error('[SocialVerse Error]', err);
  }

  const body = { error: { code, message } };
  if (err.details) body.error.details = err.details;
  return res.status(status).json(body);
}

module.exports = { notFoundHandler, errorHandler };
