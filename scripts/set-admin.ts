/**
 * Sets the admin sign-in email and password directly in the database.
 * Use it when the admin password is forgotten and the reset email cannot be received.
 *
 *   npm run admin:set -- you@example.com "your-new-password-14+"
 *
 * Reads MONGODB_URI from .env. Every open admin session is signed out.
 */
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from '../server/db.ts';
import AdminModel from '../server/models/Admin.ts';

const MIN_PASSWORD = 14;

function loadEnv(): void {
  if (!fs.existsSync('.env')) return;
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  }
}

async function main(): Promise<void> {
  loadEnv();
  const [emailArg, password] = process.argv.slice(2);
  const email = (emailArg || '').trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
    console.error('Usage: npm run admin:set -- you@example.com "your-new-password"');
    process.exit(1);
  }
  if (password.length < MIN_PASSWORD) {
    console.error(`The password must be at least ${MIN_PASSWORD} characters long.`);
    process.exit(1);
  }

  await connectDB();
  const passwordHash = await bcrypt.hash(password, 12);
  const admins = await AdminModel.find().select('id email').lean();

  if (admins.length > 1) {
    const target = admins.find((a) => a.email === email);
    if (!target) {
      console.error(`There are ${admins.length} admins. Pass the email of one of them: ${admins.map((a) => a.email).join(', ')}`);
      process.exit(1);
    }
    await AdminModel.updateOne({ id: target.id }, { $set: { passwordHash }, $inc: { tokenVersion: 1 } });
  } else if (admins.length === 1) {
    await AdminModel.updateOne({ id: admins[0].id }, { $set: { email, passwordHash }, $inc: { tokenVersion: 1 } });
  } else {
    await AdminModel.create({
      id: 'admin-' + randomBytes(8).toString('hex'),
      name: 'Store Admin',
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
      tokenVersion: 0,
    });
  }

  console.log(`Done. Sign in to the admin panel with ${email} and your new password.`);
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error('Could not update the admin account:', error instanceof Error ? error.message : error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
