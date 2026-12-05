
import dns from 'node:dns';
import mongoose from 'mongoose';

dns.setServers(['8.8.8.8', '1.1.1.1']);

let connectionPromise: Promise<void> | null = null;

const connectDB = async (): Promise<void> => {
  const mongoURI = process.env.MONGODB_URI;

  if (!mongoURI) {
    throw new Error('MONGODB_URI is missing in environment variables.');
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(mongoURI)
      .then(() => {
        console.log('MongoDB connected successfully!');
      })
      .catch((error) => {
        console.error('MongoDB connection failed:', error);
        throw error;
      })
      .finally(() => {
        connectionPromise = null;
      });
  }

  await connectionPromise;
};

export default connectDB;
