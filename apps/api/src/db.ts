import mongoose from 'mongoose';

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function waitForPrimary(timeoutMs = 30000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const hello = await mongoose.connection.db?.admin().command({ hello: 1 });
      if (hello?.isWritablePrimary || hello?.ismaster) return;
    } catch (_) {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('MongoDB replica set primary was not elected before timeout');
}

export function databaseReady(): boolean { return mongoose.connection.readyState === 1; }
export async function replicaSetReady(): Promise<boolean> {
  if (!databaseReady()) return false;
  try {
    const hello = await mongoose.connection.db?.admin().command({ hello: 1 });
    return Boolean(hello?.isWritablePrimary || hello?.ismaster);
  } catch (_) { return false; }
}
