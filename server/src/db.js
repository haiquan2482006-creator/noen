import mongoose from 'mongoose';
import { User } from './models/User.js';
import { Session } from './models/Session.js';
import { Card } from './models/Card.js';
import { Image } from './models/Image.js';
import { Visit } from './models/Visit.js';

let cachedConnectPromise = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Thiếu biến môi trường MONGODB_URI.');
  }

  if (!cachedConnectPromise) {
    cachedConnectPromise = mongoose
      .connect(uri, {
        dbName: 'noen',
        serverSelectionTimeoutMS: 8000,
      })
      .then(async (conn) => {
        if (!process.env.VERCEL) {
          await Promise.allSettled([
            User.createCollection(),
            Session.createCollection(),
            Card.createCollection(),
            Image.createCollection(),
            Visit.createCollection(),
          ]);
        }
        console.log(`Connected to MongoDB database: "${conn.connection.name}"`);
        return conn.connection;
      })
      .catch((err) => {
        cachedConnectPromise = null;
        throw err;
      });
  }

  return cachedConnectPromise;
}
