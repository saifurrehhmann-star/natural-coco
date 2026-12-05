
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import connectDB from './db';
import Product from './models/Product';
import Category from './models/Category';
import Banner from './models/Banner';
import Customer from './models/Customer';
import Order from './models/Order';
import Admin from './models/Admin';
import Settings from './models/Settings';

// Load environment variables from .env
const envPath = path.join(process.cwd(), '.env');

if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);

  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);

    if (!match || match[1] in process.env) continue;

    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

async function migrate() {
  try {
    const storePath = path.join(process.cwd(), 'data', 'store.json');

    if (!fs.existsSync(storePath)) {
      throw new Error('data/store.json file not found.');
    }

    const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));

    await connectDB();

    console.log('Starting data migration...');

    async function importRecords(
      Model: any,
      records: any[],
      collectionName: string
    ) {
      if (!Array.isArray(records) || records.length === 0) {
        console.log(`${collectionName}: No records to import.`);
        return;
      }

      const operations = records.map((record) => ({
        updateOne: {
          filter: { id: record.id },
          update: { $setOnInsert: record },
          upsert: true,
        },
      }));

      const result = await Model.bulkWrite(operations);

      console.log(
        `${collectionName}: ${result.upsertedCount} imported, existing records preserved.`
      );
    }

    await importRecords(Product, store.products || [], 'Products');
    await importRecords(Category, store.categories || [], 'Categories');
    await importRecords(Banner, store.banners || [], 'Banners');

    const customers = [];

    for (const customer of store.customers || []) {
      const { password, passwordHash, ...customerData } = customer;

      const safeCustomer = {
        ...customerData,
        passwordHash:
          passwordHash ||
          await bcrypt.hash(
            password?.trim() || '123456',
            12
          ),
      };

      customers.push(safeCustomer);
    }

    await importRecords(Customer, customers, 'Customers');
    await importRecords(Order, store.orders || [], 'Orders');
    await importRecords(Admin, store.admins || [], 'Admins');

    if (store.settings) {
      await Settings.updateOne(
        {},
        { $setOnInsert: store.settings },
        { upsert: true }
      );

      console.log('Settings: Imported or existing settings preserved.');
    }

    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

migrate();
