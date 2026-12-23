import mongoose, { Schema, model } from 'mongoose';
import type { StoreSettings } from '../../src/types';

const settingsSchema = new Schema<StoreSettings>(
  {
    name: { type: String, required: true },
    logo: { type: String, default: '' },
    phone: { type: String, default: '' },
    whatsapp: { type: String, default: '' },
    email: { type: String, default: '' },
    about: { type: String, default: '' },
    address: { type: String, default: '' },
    addressMapUrl: { type: String, default: '' },
    freeShippingThreshold: { type: Number, default: 3000, min: 0 },
    paymentMethods: { type: [Schema.Types.Mixed], default: [] },
    googleAnalyticsId: String,
    googleTagManagerId: String,
    googleSiteVerification: String,
    metaPixelId: String,
    tiktokPixelId: String,
    customHeadScript: String,
    trackingEnabled: { type: Boolean, default: true },
    facebookUrl: { type: String, default: '' },
    instagramUrl: { type: String, default: '' },
    twitterUrl: { type: String, default: '' },
    orderNotifyEmail: { type: String, default: '' },
    blogPosts: { type: [Schema.Types.Mixed], default: [] },
    // Not set until the admin saves it: the website then shows the built-in lines.
    promiseStrip: { type: [String], default: undefined },
    // "+" quick-add button on product cards (off: customers open the product to add it).
    quickAddEnabled: { type: Boolean, default: true },
    // Daily ordering hours (Pakistan time). Not set: orders are taken all day.
    storeHours: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
);

const SettingsModel =
  (mongoose.models.Settings as mongoose.Model<StoreSettings>) ||
  model<StoreSettings>('Settings', settingsSchema);

export default SettingsModel;
