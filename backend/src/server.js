'use strict';

const config = require('./config/env');
const app = require('./app');

const PORT = Number(process.env.PORT) || 5000;
const HOST = config.isProd ? '0.0.0.0' : '127.0.0.1';

const server = app.listen(PORT, HOST, () => {
  console.log(`SocialVerse backend running at http://${HOST}:${PORT}`);
  console.log(`Health check: http://${HOST}:${PORT}/api/health`);
  console.log(`Trust proxy: ${app.get('trust proxy')}`);
  console.log(
    config.dataProvider === 'supabase'
      ? 'Data provider: supabase (PostgreSQL + Auth + Storage with RLS enforced)'
      : 'Data provider: memory (Telugu mock store active)'
  );
  if (config.jwtUsingEphemeralSecret && !config.isProd && config.dataProvider !== 'supabase') {
    console.log('Note: Using ephemeral dev JWT secret. Set JWT_SECRET in backend/.env for persistent sessions across restarts.');
  }
});

// Graceful shutdown for Render restarts / deploys
function shutdown(signal) {
  console.log(`${signal} received — closing server cleanly...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', reason => {
  console.error('[SocialVerse unhandledRejection]', reason);
});
process.on('uncaughtException', err => {
  console.error('[SocialVerse uncaughtException]', err);
  shutdown('uncaughtException');
});
