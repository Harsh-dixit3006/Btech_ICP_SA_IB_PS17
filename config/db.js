import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { getEnv } from './env.js';

let memoryServer = null;

export async function connectDB(overrideUri = '') {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const { mongoUri } = getEnv();
  const targetUri = overrideUri || mongoUri;

  if (targetUri) {
    try {
      await mongoose.connect(targetUri, {
        serverSelectionTimeoutMS: 2500,
        connectTimeoutMS: 2500,
      });
      return mongoose.connection;
    } catch (err) {
      console.warn(
        `Unable to connect to configured MONGO_URI (${err.message}). Falling back to local in-memory MongoDB.`
      );
      await mongoose.disconnect().catch(() => {});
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
