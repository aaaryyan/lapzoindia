import app from './app.js';
import { env } from './config/env.js';
import { startCleanupJob } from './services/cleanup.js';

const onListening = () => {
  console.log(`Lapzo API running on port ${env.PORT}${env.HOST ? ` (${env.HOST})` : ''} (${env.NODE_ENV})`);
  startCleanupJob();
};
if (env.HOST) app.listen(env.PORT, env.HOST, onListening); else app.listen(env.PORT, onListening);
