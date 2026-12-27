import { app } from './app';
import { connectDatabase, waitForPrimary } from './db';
import { cleanupUnattachedMedia } from './issues/routes';
import { loadConfig } from './config';

const config = loadConfig();
const port = config.port;
const uri = config.mongoUri;

async function main() {
  await connectDatabase(uri);
  await waitForPrimary();
  await cleanupUnattachedMedia();
  const mediaCleanup = setInterval(() => void cleanupUnattachedMedia(), 24 * 60 * 60 * 1000);
  mediaCleanup.unref();
  const server = app.listen(port, () => console.log(`NagarSathi API listening on ${port}`));
  const shutdown = async (signal: string) => { console.log(`${signal}: shutting down`); clearInterval(mediaCleanup); await new Promise<void>((resolve) => server.close(() => resolve())); const mongoose = await import('mongoose'); await mongoose.default.disconnect(); process.exit(0); };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
main().catch((error) => { console.error('API failed to start', error); process.exit(1); });
