'use strict';

const config = require('./config/env');
const app = require('./app');

app.listen(config.port, '127.0.0.1', () => {
  console.log(`SocialVerse backend running at http://127.0.0.1:${config.port}`);
  console.log(`Health check: http://127.0.0.1:${config.port}/api/health`);
  console.log(
    config.dataProvider === 'supabase'
      ? 'Data provider: supabase (PostgreSQL + Auth + Storage with RLS enforced)'
      : 'Data provider: memory (Telugu mock store active)'
  );
  if (config.jwtUsingEphemeralSecret && !config.isProd && config.dataProvider !== 'supabase') {
    console.log('Note: Using ephemeral dev JWT secret. Set JWT_SECRET in backend/.env for persistent sessions across restarts.');
  }
});
