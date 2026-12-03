import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { getEnv } from './env.js';

let memoryServer = null;

export async function connectDB(overrideUri = '') {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const { mongoUri, nodeEnv, allowMemoryDb } = getEnv();
  const targetUri = overrideUri || mongoUri;
  const requirePersistentDb = nodeEnv === 'production' && !allowMemoryDb;

  if (!targetUri && requirePersistentDb) {
    throw new Error(
      'MONGO_URI is required in production. Set MONGO_URI or explicitly enable ALLOW_MEMORY_DB=true.'
    );
  }

  if (targetUri) {
    try {
      await mongoose.connect(targetUri, {
        serverSelectionTimeoutMS: 2500,
        connectTimeoutMS: 2500,
      });
      return mongoose.connection;
    } catch (err) {
      await mongoose.disconnect().catch(() => {});
      if (requirePersistentDb) {
        throw new Error(`Failed to connect to configured MONGO_URI in production: ${err.message}`);
      }
      console.warn(
        `Unable to connect to configured MONGO_URI (${err.message}). Falling back to local in-memory MongoDB.`
      );
    }
  }

  if (!memoryServer) {
    memoryServer = await MongoMemoryServer.create();
  }
  await mongoose.connect(memoryServer.getUri());
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
