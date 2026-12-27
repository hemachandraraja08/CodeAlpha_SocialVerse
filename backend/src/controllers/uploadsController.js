'use strict';

const fs = require('fs');
const path = require('path');
const config = require('../config/env');
const { isSupabaseMode } = require('../middleware/auth');
const AppError = require('../utils/AppError');

async function uploadSingleImage(req, res, next) {
  try {
    if (!req.file) {
      return next(new AppError(400, 'No image file provided under field name "image".', 'FILE_REQUIRED'));
    }

    if (isSupabaseMode()) {
      const storagePath = `${req.user.id}/${req.file.filename}`;
      const fileBuffer = fs.readFileSync(req.file.path);
      const { error } = await req.supabase.storage
        .from(config.supabase.storageBucket)
        .upload(storagePath, fileBuffer, {
          contentType: req.file.mimetype,
          upsert: false
        });

      // Clean up temporary local file after uploading to Supabase Storage
      fs.unlink(req.file.path, () => {});

      if (error) {
        return next(new AppError(500, error.message || 'Storage upload failed.', 'STORAGE_UPLOAD_FAILED'));
      }

      const { data: signed } = await req.supabase.storage
        .from(config.supabase.storageBucket)
        .createSignedUrl(storagePath, 60 * 60 * 24);

      return res.status(201).json({
        storage: 'supabase',
        bucket: config.supabase.storageBucket,
        path: storagePath,
        filename: path.basename(storagePath),
        mimeType: req.file.mimetype,
        size: req.file.size,
        url: signed ? signed.signedUrl : storagePath
      });
    }

    const url = `/uploads/${req.file.filename}`;
    return res.status(201).json({
      storage: 'local-dev',
      filename: req.file.filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
      url
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { uploadSingleImage };
