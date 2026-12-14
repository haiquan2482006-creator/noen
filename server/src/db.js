import mongoose from 'mongoose';
import { User } from './models/User.js';
import { Session } from './models/Session.js';
import { Card } from './models/Card.js';

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Thiếu biến môi trường MONGODB_URI trong server/.env');
  }

  await mongoose.connect(uri, {
    dbName: 'noen',
  });

  // Ensure collections exist immediately so database "noen" appears in MongoDB Atlas Data Explorer
  await Promise.all([
    User.createCollection(),
    Session.createCollection(),
    Card.createCollection(),
  ]);

  console.log(`Connected to MongoDB database: "${mongoose.connection.name}"`);
  return mongoose.connection;
}
