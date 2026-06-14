import mongoose from 'mongoose';
import { env } from '../config/env';
import { logger } from '../lib/logger';

let connected = false;

export async function connectMongo(): Promise<void> {
  try {
    await mongoose.connect(env.MONGODB_URI);
    connected = true;
    logger.info('MongoDB connected');
  } catch (err) {
    logger.error({ err }, 'MongoDB connection failed');
  }
}

export function isMongoConnected(): boolean {
  return connected && mongoose.connection.readyState === 1;
}
