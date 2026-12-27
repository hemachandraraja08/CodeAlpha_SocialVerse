'use strict';

const config = require('./config/env');
const app = require('./app');

const PORT = Number(process.env.PORT) || 5000;
const HOST = config.isProd ? '0.0.0.0' : '127.0.0.1';

app.listen(PORT, HOST, () => {
  console.log(`SocialVerse backend running at http://${HOST}:${PORT}`);
  console.log(`Health check: http://${HOST}:${PORT}/api/health`);
  console.log(
    config.dataProvider === 'supabase'
      ? 'Data provider: supabase (PostgreSQL + Auth + Storage with RLS enforced)'
      : 'Data provider: memory (Telugu mock store active)'
  );
  if (config.jwtUsingEphemeralSecret && !config.isProd && config.dataProvider !== 'supabase') {
    console.log('Note: Using ephemeral dev JWT secret. Set JWT_SECRET in backend/.env for persistent sessions across restarts.');
  }
});
