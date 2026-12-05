// server.ts
import express from "express";
import cors from "cors";
import fs2 from "node:fs";
import path2 from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

// src/data.ts
var PICKUP_LOCATIONS = [
  {
    id: "khi-main",
    city: "Karachi",
    name: "Natura Coco Flagship Store",
    address: "Shop 7, Bahadurabad Chowrangi, Karachi 74800",
    mapUrl: "https://www.google.com/maps?q=Bahadurabad+Chowrangi+Karachi",
    hours: "Open 24/7",
    readyIn: "20\u201330 min"
  }
];
var CATEGORIES = [
  { id: "fresh-coconuts", name: "Fresh Coconuts", tagline: "Sourced fresh, delivered nationwide", nationwide: true, emoji: "coconut" },
  { id: "bottled-coconut-water", name: "Bottled Coconut Water", tagline: "Pure, chilled, no preservatives", nationwide: false, emoji: "bottle" },
  { id: "fresh-juices", name: "Fresh Natural Juices", tagline: "Cold-pressed daily in Karachi", nationwide: false, emoji: "juice" },
  { id: "bundles", name: "Bundles & Combos", tagline: "Save more on multi-packs", nationwide: false, emoji: "bundle" },
  { id: "extras", name: "Extras & Add-ons", tagline: "Little treats to complete your order", nationwide: false, emoji: "extra" }
];
var sizeVariation = (sizes) => ({
  id: "size",
  name: "Size",
  type: "single",
  required: true,
  options: sizes
});
var sugarVariation = () => ({
  id: "sugar",
  name: "Sugar Level",
  type: "single",
  required: true,
  options: [
    { id: "no-sugar", label: "No Added Sugar", priceDelta: 0 },
    { id: "regular", label: "Regular", priceDelta: 0 }
  ]
});
var PRODUCTS = [
  // Fresh Coconuts — nationwide
  {
    id: "fc-tender-6",
    categoryId: "fresh-coconuts",
    name: "Tender Young Coconuts",
    image: "https://images.pexels.com/photos/16005627/pexels-photo-16005627.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 1200,
    originalPrice: 1500,
    unit: "pack of 6",
    badge: "Nationwide",
    description: "Hand-picked tender coconuts, packed in protective crates and shipped across Pakistan. Each coconut holds pure, naturally sweet water.",
    variations: [
      sizeVariation([
        { id: "pack-6", label: "Pack of 6", priceDelta: 0 },
        { id: "pack-12", label: "Pack of 12", priceDelta: 2200 }
      ])
    ]
  },
  {
    id: "fc-malai-9",
    categoryId: "fresh-coconuts",
    name: "Malai Coconuts (Thick Meat)",
    image: "https://images.pexels.com/photos/8995296/pexels-photo-8995296.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 1650,
    unit: "pack of 9",
    badge: "Nationwide",
    description: "Mature coconuts prized for their thick, creamy malai meat \u2014 ideal for cooking, desserts, and fresh snacking.",
    variations: [
      sizeVariation([
        { id: "pack-9", label: "Pack of 9", priceDelta: 0 },
        { id: "pack-18", label: "Pack of 18", priceDelta: 3e3 }
      ])
    ]
  },
  {
    id: "fc-mixed-12",
    categoryId: "fresh-coconuts",
    name: "Mixed Box (Tender + Malai)",
    image: "https://images.pexels.com/photos/18139256/pexels-photo-18139256.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 2100,
    originalPrice: 2400,
    unit: "pack of 12",
    badge: "Bestseller",
    description: "The best of both \u2014 six tender coconuts for drinking and six malai coconuts for eating. A complete coconut experience.",
    variations: [
      sizeVariation([
        { id: "pack-12", label: "Pack of 12", priceDelta: 0 }
      ])
    ]
  },
  // Bottled Coconut Water — Karachi only
  {
    id: "bcw-orig",
    categoryId: "bottled-coconut-water",
    name: "Pure Coconut Water",
    image: "https://images.pexels.com/photos/16077079/pexels-photo-16077079.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 180,
    originalPrice: 220,
    badge: "Karachi only",
    description: "Freshly extracted coconut water, bottled chilled with zero preservatives. Drink it cold for the most refreshing hit.",
    variations: [
      sizeVariation([
        { id: "250", label: "250ml", priceDelta: 0 },
        { id: "500", label: "500ml", priceDelta: 90 },
        { id: "1l", label: "1 Litre", priceDelta: 240 }
      ]),
      sugarVariation()
    ]
  },
  {
    id: "bcw-mint",
    categoryId: "bottled-coconut-water",
    name: "Coconut Water with Mint",
    image: "https://images.pexels.com/photos/3651044/pexels-photo-3651044.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 210,
    unit: "500ml",
    badge: "Karachi only",
    description: "Coconut water brightened with fresh mint \u2014 cooling, hydrating, and perfect for Karachi heat.",
    variations: [
      sizeVariation([
        { id: "250", label: "250ml", priceDelta: -30 },
        { id: "500", label: "500ml", priceDelta: 0 },
        { id: "1l", label: "1 Litre", priceDelta: 180 }
      ])
    ]
  },
  {
    id: "bcw-pulp",
    categoryId: "bottled-coconut-water",
    name: "Coconut Water with Malai Pulp",
    image: "https://images.pexels.com/photos/13871766/pexels-photo-13871766.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 240,
    unit: "500ml",
    badge: "New",
    description: "Coconut water with soft, tender malai pieces floating inside \u2014 a drink and a snack in one bottle.",
    variations: [
      sizeVariation([
        { id: "500", label: "500ml", priceDelta: 0 },
        { id: "1l", label: "1 Litre", priceDelta: 210 }
      ])
    ]
  },
  // Fresh Natural Juices — Karachi only
  {
    id: "j-mango",
    categoryId: "fresh-juices",
    name: "Fresh Mango Juice",
    image: "https://images.pexels.com/photos/6174874/pexels-photo-6174874.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 320,
    originalPrice: 380,
    unit: "500ml",
    badge: "Seasonal",
    description: "Sindhri mangoes cold-pressed to a silky nectar. Available fresh only in mango season.",
    variations: [
      sizeVariation([
        { id: "250", label: "250ml", priceDelta: -110 },
        { id: "500", label: "500ml", priceDelta: 0 },
        { id: "1l", label: "1 Litre", priceDelta: 280 }
      ]),
      sugarVariation()
    ]
  },
  {
    id: "j-orange",
    categoryId: "fresh-juices",
    name: "Fresh Orange Juice",
    image: "https://images.pexels.com/photos/6416553/pexels-photo-6416553.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 300,
    unit: "500ml",
    badge: "Karachi only",
    description: "Hand-squeezed oranges, nothing added. Bright, tangy, and packed with vitamin C.",
    variations: [
      sizeVariation([
        { id: "250", label: "250ml", priceDelta: -100 },
        { id: "500", label: "500ml", priceDelta: 0 },
        { id: "1l", label: "1 Litre", priceDelta: 260 }
      ]),
      sugarVariation()
    ]
  },
  {
    id: "j-citrus-mint",
    categoryId: "fresh-juices",
    name: "Citrus Mint Cooler",
    image: "https://images.pexels.com/photos/27287004/pexels-photo-27287004.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 290,
    unit: "500ml",
    badge: "Karachi only",
    description: "Orange, lemon, and lime shaken with mint and a touch of pink salt. A heatwave lifesaver.",
    variations: [
      sizeVariation([
        { id: "250", label: "250ml", priceDelta: -90 },
        { id: "500", label: "500ml", priceDelta: 0 },
        { id: "1l", label: "1 Litre", priceDelta: 240 }
      ]),
      sugarVariation()
    ]
  },
  {
    id: "j-dragonfruit",
    categoryId: "fresh-juices",
    name: "Dragon Fruit Smoothie",
    image: "https://images.pexels.com/photos/34375012/pexels-photo-34375012.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 360,
    unit: "500ml",
    badge: "New",
    description: "Dragon fruit blended with coconut water for a vivid pink, antioxidant-rich smoothie.",
    variations: [
      sizeVariation([
        { id: "500", label: "500ml", priceDelta: 0 },
        { id: "1l", label: "1 Litre", priceDelta: 320 }
      ]),
      sugarVariation()
    ]
  },
  {
    id: "j-blood-orange",
    categoryId: "fresh-juices",
    name: "Blood Orange Press",
    image: "https://images.pexels.com/photos/13546345/pexels-photo-13546345.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 340,
    unit: "500ml",
    badge: "Karachi only",
    description: "Deep ruby blood oranges cold-pressed for a bold, berry-like citrus juice.",
    variations: [
      sizeVariation([
        { id: "250", label: "250ml", priceDelta: -110 },
        { id: "500", label: "500ml", priceDelta: 0 },
        { id: "1l", label: "1 Litre", priceDelta: 300 }
      ]),
      sugarVariation()
    ]
  },
  // Bundles & Combos — Karachi only
  {
    id: "b-cw6",
    categoryId: "bundles",
    name: "Coconut Water 6-Pack",
    image: "https://images.pexels.com/photos/1413469/pexels-photo-1413469.png?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 1100,
    originalPrice: 1320,
    unit: "6 \xD7 500ml",
    badge: "Save 17%",
    description: "Six bottles of pure coconut water at a bundle price. Stock the fridge for the week.",
    variations: [
      {
        id: "flavor",
        name: "Flavour Mix",
        type: "single",
        required: true,
        options: [
          { id: "all-orig", label: "All Original", priceDelta: 0 },
          { id: "mix", label: "Original + Mint Mix", priceDelta: 120 },
          { id: "all-mint", label: "All Mint", priceDelta: 180 }
        ]
      }
    ]
  },
  {
    id: "b-juicebox",
    categoryId: "bundles",
    name: "Juice Variety Box",
    image: "https://images.pexels.com/photos/8557143/pexels-photo-8557143.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 1450,
    originalPrice: 1700,
    unit: "5 \xD7 500ml",
    badge: "Best value",
    description: "One each of mango, orange, citrus mint, blood orange, and dragon fruit. A full juice tasting.",
    variations: [
      sugarVariation()
    ]
  },
  {
    id: "b-family",
    categoryId: "bundles",
    name: "Family Hydration Bundle",
    image: "https://images.pexels.com/photos/38853682/pexels-photo-38853682.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 2200,
    originalPrice: 2600,
    unit: "10 bottles + 6 coconuts",
    badge: "Save 15%",
    description: "Ten bottles of coconut water plus six tender coconuts \u2014 the complete hydration kit for the whole family.",
    variations: [
      {
        id: "size",
        name: "Bottle Size",
        type: "single",
        required: true,
        options: [
          { id: "500", label: "10 \xD7 500ml", priceDelta: 0 },
          { id: "1l", label: "10 \xD7 1 Litre", priceDelta: 1600 }
        ]
      }
    ]
  },
  // Extras — Karachi only
  {
    id: "x-cookie",
    categoryId: "extras",
    name: "Coconut Cookies",
    image: "https://images.pexels.com/photos/28664619/pexels-photo-28664619.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 250,
    unit: "box of 12",
    description: "Buttery cookies baked with fresh coconut shavings. The perfect sweet finish to a coconut water."
  },
  {
    id: "x-water",
    categoryId: "extras",
    name: "Bottled Water 1.5L",
    image: "https://images.pexels.com/photos/36183642/pexels-photo-36183642.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 80,
    unit: "1.5L",
    description: "Chilled mineral water \u2014 a handy add-on for your delivery."
  },
  {
    id: "x-straw",
    categoryId: "extras",
    name: "Reusable Bamboo Straws (4)",
    image: "https://images.pexels.com/photos/2311854/pexels-photo-2311854.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 150,
    unit: "pack of 4",
    badge: "Eco",
    description: "Washable bamboo straws for sipping coconut water the sustainable way."
  }
];
var BRAND = {
  name: "Natura Coco",
  logo: "/logo.png",
  phone: "+92 322 8767303",
  whatsapp: "+92 322 8767303",
  email: "hello@naturacoco.pk",
  about: "Pure Nature, Real Hydration. 100% farm-fresh coconuts & natural cold-pressed juices delivered fresh and chilled to your doorstep."
};

// server/images.ts
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
var extensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "image/avif": "avif",
  "image/x-icon": "ico"
};
function saveImageDataUrl(value, uploadDirectory) {
  if (!value.startsWith("data:image/")) return value;
  const match = value.match(/^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
  if (!match) throw new Error("Unsupported or invalid image data.");
  const mime = match[1].toLowerCase();
  const bytes = Buffer.from(match[2], "base64");
  if (!bytes.length) throw new Error("The uploaded image is empty.");
  if (bytes.length > 12 * 1024 * 1024) throw new RangeError("Image is too large. Maximum upload size is 12 MB.");
  fs.mkdirSync(uploadDirectory, { recursive: true });
  const digest = createHash("sha256").update(bytes).digest("hex");
  const extension = extensions[mime] || mime.split("/")[1].replace(/[^a-z0-9]/g, "").slice(0, 10) || "img";
  const filename = `${digest}.${extension}`;
  const output = path.join(uploadDirectory, filename);
  if (!fs.existsSync(output)) {
    try {
      fs.writeFileSync(output, bytes, { flag: "wx" });
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
  }
  return `/uploads/${filename}`;
}

// src/paymentMethods.ts
var DEFAULT_PAYMENT_METHODS = [
  {
    id: "bykea",
    title: "Option 1 \u2014 Same-Day Delivery (Bykea)",
    label: "Advance Payment",
    details: [
      "Same-day delivery",
      "Delivery charges confirmed after order placement",
      "Full advance payment required"
    ],
    deliveryFee: null,
    paymentStatus: "Advance Payment Needed",
    orderMethod: "Same-Day Delivery - Via Bykea (Advance Payment)",
    etaKarachi: "Same-Day Via Bykea",
    etaNationwide: "Same-Day Via Bykea",
    enabled: true
  },
  {
    id: "cod",
    title: "Option 2 \u2014 Cash on Delivery (COD)",
    label: "Pay on Delivery",
    details: [
      "Karachi: Next-day delivery \u2014 Rs. 200",
      "Nationwide: 4\u20135 working days \u2014 Rs. 200",
      "Pay when you receive your parcel"
    ],
    deliveryFee: 200,
    paymentStatus: "Pending on Delivery (COD)",
    orderMethodKarachi: "COD (Karachi) - Next-Day Delivery",
    orderMethodNationwide: "COD (Nationwide) - 4 to 5 working days",
    etaKarachi: "Next-Day Delivery",
    etaNationwide: "4\u20135 working days",
    enabled: true
  },
  {
    id: "bank-transfer",
    title: "Option 3 \u2014 Bank Transfer",
    label: "Meezan Bank Ltd",
    details: [
      "Account title: Natura Coco",
      "Account No: 10480113260342",
      "IBAN: PK08MEZN0010480113260342"
    ],
    deliveryFee: 200,
    paymentStatus: "Awaiting Bank Transfer",
    orderMethod: "Bank Transfer - Meezan Bank",
    etaKarachi: "Next-Day Delivery",
    etaNationwide: "4\u20135 working days",
    enabled: true
  }
];

// server/db.ts
import dns from "node:dns";
import mongoose from "mongoose";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
var connectionPromise = null;
var connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI;
  if (!mongoURI) {
    throw new Error("MONGODB_URI is missing in environment variables.");
  }
  if (mongoose.connection.readyState === 1) {
    return;
  }
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoURI).then(() => {
      console.log("MongoDB connected successfully!");
    }).catch((error) => {
      console.error("MongoDB connection failed:", error);
      throw error;
    }).finally(() => {
      connectionPromise = null;
    });
  }
  await connectionPromise;
};
var db_default = connectDB;

// server/models/Product.ts
import mongoose2, { Schema, model } from "mongoose";
var faqSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true }
  },
  { _id: false }
);
var variationOptionSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    priceDelta: { type: Number, required: true }
  },
  { _id: false }
);
var variationGroupSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["single", "multi"], required: true },
    required: { type: Boolean, required: true },
    options: { type: [variationOptionSchema], default: [] }
  },
  { _id: false }
);
var productSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    categoryId: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, required: true },
    price: { type: Number, required: true },
    originalPrice: Number,
    unit: String,
    badge: String,
    description: { type: String, required: true },
    size: String,
    howToUse: String,
    benefits: [String],
    faqs: { type: [faqSchema], default: [] },
    cityVisibility: {
      type: String,
      enum: ["nationwide", "karachi_only", "custom"]
    },
    allowedCityIds: {
      type: [String],
      enum: [
        "karachi",
        "lahore",
        "islamabad",
        "rawalpindi",
        "faisalabad",
        "multan",
        "peshawar",
        "quetta"
      ]
    },
    inStock: Boolean,
    variations: { type: [variationGroupSchema], default: [] }
  },
  { timestamps: true, id: false }
);
var ProductModel = mongoose2.models.Product || model("Product", productSchema);
var Product_default = ProductModel;

// server/models/Category.ts
import mongoose3, { Schema as Schema2, model as model2 } from "mongoose";
var categorySchema = new Schema2(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    tagline: { type: String, required: true },
    nationwide: { type: Boolean, required: true },
    emoji: { type: String, required: true }
  },
  { timestamps: true, id: false }
);
var CategoryModel = mongoose3.models.Category || model2("Category", categorySchema);
var Category_default = CategoryModel;

// server/models/Banner.ts
import mongoose4, { Schema as Schema3, model as model3 } from "mongoose";
var bannerSchema = new Schema3(
  {
    id: { type: String, required: true, unique: true },
    eyebrow: { type: String, required: true },
    title: { type: String, required: true },
    subtitle: { type: String, required: true },
    price: { type: String, required: true },
    cta: { type: String, required: true },
    image: { type: String, required: true },
    align: {
      type: String,
      enum: ["left", "right"]
    },
    tone: {
      type: String,
      enum: ["palm", "cream", "coral"],
      required: true
    }
  },
  { timestamps: true, id: false }
);
var BannerModel = mongoose4.models.Banner || model3("Banner", bannerSchema);
var Banner_default = BannerModel;

// server/models/Customer.ts
import mongoose5, { Schema as Schema4, model as model4 } from "mongoose";
var customerSchema = new Schema4(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    city: String,
    address: String,
    registeredAt: { type: String, required: true },
    totalOrders: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["active", "blocked"],
      default: "active"
    },
    notes: String
  },
  { timestamps: true, id: false }
);
var CustomerModel = mongoose5.models.Customer || model4("Customer", customerSchema);
var Customer_default = CustomerModel;

// server/models/Order.ts
import mongoose6, { Schema as Schema5, model as model5 } from "mongoose";
var pickupSchema = new Schema5(
  {
    id: String,
    city: String,
    name: String,
    address: String,
    mapUrl: String,
    hours: String,
    readyIn: String
  },
  { _id: false }
);
var variationSchema = new Schema5(
  {
    groupId: String,
    groupName: String,
    optionId: String,
    label: String,
    priceDelta: Number
  },
  { _id: false }
);
var itemSchema = new Schema5(
  {
    key: { type: String, required: true },
    productId: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, required: true },
    basePrice: { type: Number, required: true },
    variations: { type: [variationSchema], default: [] },
    quantity: { type: Number, required: true }
  },
  { _id: false }
);
var orderSchema = new Schema5(
  {
    ref: { type: String, required: true, unique: true },
    mode: {
      type: String,
      enum: ["delivery", "pickup"],
      required: true
    },
    cityId: { type: String, default: null },
    deliveryArea: String,
    pickup: { type: pickupSchema, default: null },
    address: { type: String, required: true },
    phone: { type: String, required: true },
    customerName: String,
    customerEmail: String,
    customerId: String,
    items: { type: [itemSchema], default: [] },
    itemsTotal: { type: Number, required: true },
    tax: { type: Number, required: true },
    deliveryFee: { type: Number, required: true },
    total: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentStatus: String,
    notes: String,
    placedAt: { type: String, required: true },
    eta: { type: String, required: true },
    stage: {
      type: String,
      enum: ["placed", "prep", "transit", "delivered"],
      default: "placed"
    }
  },
  { timestamps: true, id: false }
);
var OrderModel = mongoose6.models.Order || model5("Order", orderSchema);
var Order_default = OrderModel;

// server/models/Admin.ts
import mongoose7, { Schema as Schema6, model as model6 } from "mongoose";
var adminSchema = new Schema6(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: { type: String, required: true, select: false },
    createdAt: { type: String, required: true },
    tokenVersion: { type: Number, default: 0 }
  },
  { timestamps: true, id: false }
);
var AdminModel = mongoose7.models.Admin || model6("Admin", adminSchema);
var Admin_default = AdminModel;

// server/models/Settings.ts
import mongoose8, { Schema as Schema7, model as model7 } from "mongoose";
var settingsSchema = new Schema7(
  {
    name: { type: String, required: true },
    logo: { type: String, default: "" },
    phone: { type: String, default: "" },
    whatsapp: { type: String, default: "" },
    email: { type: String, default: "" },
    about: { type: String, default: "" },
    address: { type: String, default: "" },
    freeShippingThreshold: { type: Number, default: 3e3 },
    paymentMethods: { type: [Schema7.Types.Mixed], default: [] },
    googleAnalyticsId: String,
    googleTagManagerId: String,
    googleSiteVerification: String,
    metaPixelId: String,
    tiktokPixelId: String,
    customHeadScript: String,
    trackingEnabled: { type: Boolean, default: true }
  },
  { timestamps: true }
);
var SettingsModel = mongoose8.models.Settings || model7("Settings", settingsSchema);
var Settings_default = SettingsModel;

// src/seedData.ts
var INITIAL_PRODUCTS = [
  {
    id: "fc-tender-6",
    categoryId: "fresh-coconuts",
    name: "Tender Young Coconuts",
    image: "https://images.pexels.com/photos/16005627/pexels-photo-16005627.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 1200,
    originalPrice: 1500,
    unit: "pack of 6",
    badge: "Nationwide",
    size: "Pack of 6 (Approx. 1.8L - 2.2L total water)",
    cityVisibility: "nationwide",
    inStock: true,
    description: "Hand-picked green tender coconuts sourced directly from coastal farms. Packed with naturally sweet water rich in vital potassium, magnesium, and natural electrolytes.",
    howToUse: "Chill the coconuts in the refrigerator for 2-3 hours for best taste. Cut off the top crown with a heavy kitchen knife or coconut opener, insert a straw, and drink immediately. Once finished, scoop out the thin, jelly-like tender flesh with a spoon.",
    benefits: [
      "100% Raw & unprocessed natural isotonic beverage",
      "Rich in potassium and magnesium for instant muscle recovery",
      "Naturally low in calories with zero cholesterol and zero fat",
      "Promotes digestive wellness and maintains electrolyte balance",
      "Helps maintain clear, hydrated, and glowing skin"
    ],
    faqs: [
      {
        question: "How much water does each tender coconut contain?",
        answer: "Each fresh tender coconut contains approximately 300ml to 400ml of pure, sweet coconut water."
      },
      {
        question: "How long can I store these coconuts at home?",
        answer: "Whole, uncut tender coconuts can be kept at room temperature in a dry and shaded place for up to 7-10 days, or refrigerated for up to 3 weeks."
      },
      {
        question: "How do you ship fresh coconuts nationwide without damage?",
        answer: "We pack our coconuts in custom heavy-duty shock-absorbing ventilated crates with protective padding, ensuring they arrive completely undamaged and fresh."
      },
      {
        question: "Is any sugar, water, or preservative added?",
        answer: "Absolutely nothing! These are 100% natural, intact whole coconuts straight from the palm tree."
      },
      {
        question: "Is coconut water safe for children and pregnant women?",
        answer: "Yes, natural coconut water is gentle, clean, and nutritious for people of all ages. However, consult your doctor for any specific dietary limits."
      },
      {
        question: "How do I open the coconut at home easily?",
        answer: "Slice away the fibrous green tip using a chef knife or cleaver until you see the round hard shell, then give 2-3 firm taps with the back of the knife to crack the lid open."
      },
      {
        question: "Does this tender coconut have malai (meat)?",
        answer: "Yes, tender young coconuts have soft, translucent, jelly-like malai which is very light and delicious to scoop."
      }
    ],
    variations: [
      {
        id: "size",
        name: "Pack Size",
        type: "single",
        required: true,
        options: [
          { id: "pack-6", label: "Pack of 6", priceDelta: 0 },
          { id: "pack-12", label: "Pack of 12", priceDelta: 2200 }
        ]
      }
    ]
  },
  {
    id: "fc-malai-9",
    categoryId: "fresh-coconuts",
    name: "Malai Coconuts (Thick Meat)",
    image: "https://images.pexels.com/photos/8995296/pexels-photo-8995296.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 1650,
    unit: "pack of 9",
    badge: "Nationwide",
    size: "Pack of 9 Medium-Large Coconuts",
    cityVisibility: "nationwide",
    inStock: true,
    description: "Semi-mature coconuts prized for their thick, rich, and creamy coconut malai. Perfect for making traditional desserts, coconut curries, or eating fresh with a touch of honey.",
    howToUse: "Crack open the coconut, pour out the sweet water into a glass, and use a sturdy spoon or scraper to collect the thick, velvety white meat. Ideal for blending into shakes, curries, or baking.",
    benefits: [
      "High in healthy Medium-Chain Triglycerides (MCTs) that boost metabolism",
      "Excellent source of dietary fiber that supports gut health",
      "Provides sustained, clean energy throughout the day",
      "Rich in antioxidants and beneficial plant fats"
    ],
    faqs: [
      {
        question: "What is the texture of the malai in these coconuts?",
        answer: "The meat is firm yet tender and creamy, significantly thicker than tender young coconuts, giving a rich coconut flavor."
      },
      {
        question: "Can I use this malai for cooking and desserts?",
        answer: "Yes! It is ideal for kheer, coconut barfi, smoothies, coastal curries, and healthy keto snacks."
      },
      {
        question: "Does it still have coconut water inside?",
        answer: "Yes, each coconut still holds about 200ml to 250ml of naturally sweet, refreshing coconut water."
      },
      {
        question: "How long can the extracted malai stay fresh?",
        answer: "Once scooped out, store the malai in an airtight container in your refrigerator and consume within 3-4 days, or freeze for up to 1 month."
      },
      {
        question: "Do you deliver this to Lahore, Islamabad, and other cities?",
        answer: "Yes, this product is eligible for nationwide courier delivery across all major cities of Pakistan."
      },
      {
        question: "What if a coconut arrives dried out or spoiled?",
        answer: "We offer a 100% Freshness Guarantee. Simply send a photo on our WhatsApp number within 24 hours of delivery for an instant replacement or refund."
      }
    ],
    variations: [
      {
        id: "size",
        name: "Pack Size",
        type: "single",
        required: true,
        options: [
          { id: "pack-9", label: "Pack of 9", priceDelta: 0 },
          { id: "pack-18", label: "Pack of 18", priceDelta: 3e3 }
        ]
      }
    ]
  },
  {
    id: "fc-mixed-12",
    categoryId: "fresh-coconuts",
    name: "Mixed Box (Tender + Malai)",
    image: "https://images.pexels.com/photos/18139256/pexels-photo-18139256.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 2100,
    unit: "pack of 12",
    badge: "Popular",
    size: "12 Coconuts (6 Tender + 6 Malai)",
    cityVisibility: "nationwide",
    inStock: true,
    description: "The ultimate sampler box: 6 tender young coconuts loaded with refreshing water, plus 6 semi-mature coconuts rich with thick malai meat. The best of both worlds in one delivery.",
    howToUse: "Enjoy the tender coconuts first for instant hydration after workouts or hot afternoons, and use the malai coconuts for morning breakfast smoothies or family desserts.",
    benefits: [
      "Complete coconut experience with both drinking water and edible meat",
      "Saves money compared to purchasing individual packs",
      "Provides daily natural hydration for the entire family"
    ],
    faqs: [
      {
        question: "How are the tender and malai coconuts differentiated in the box?",
        answer: "Each coconut is labeled or color-marked so you can easily distinguish between the drinking coconuts and the malai coconuts."
      },
      {
        question: "What is the shelf life of this mixed box?",
        answer: "Keep the crate in a cool, ventilated area. The tender coconuts are best consumed within 7 days, and malai coconuts within 14 days."
      },
      {
        question: "Can I customize the ratio of tender vs malai?",
        answer: "Yes, you can leave a note during checkout or message our customer care on WhatsApp if you prefer an 8/4 split."
      },
      {
        question: "How fast is nationwide delivery for this box?",
        answer: "Orders to Lahore, Islamabad, Rawalpindi, and Faisalabad typically take 2-3 business days via priority express logistics."
      },
      {
        question: "Is COD available for nationwide orders?",
        answer: "Yes! Cash on Delivery is available across all serviceable cities in Pakistan."
      }
    ]
  },
  {
    id: "cw-pure-500",
    categoryId: "bottled-coconut-water",
    name: "Pure Raw Coconut Water",
    image: "https://images.pexels.com/photos/8995296/pexels-photo-8995296.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 220,
    unit: "500ml bottle",
    badge: "Chilled Daily",
    size: "500ml Chilled Bottle",
    cityVisibility: "karachi_only",
    inStock: true,
    description: "100% pure tender coconut water, extracted and bottled fresh on the day of delivery in Karachi. Never heated, never concentrated, zero additives.",
    howToUse: "Keep refrigerated between 2\xB0C and 4\xB0C at all times. Shake gently before drinking and consume within 24 to 36 hours of delivery.",
    benefits: [
      "Zero added sugars, syrups, or artificial flavors",
      "Naturally isotonic with 5 essential electrolytes (K, Na, Mg, Ca, P)",
      "Aids in rapid hydration during Karachi heatwaves",
      "Gentle on the stomach and supports healthy blood pressure"
    ],
    faqs: [
      {
        question: "Why is this product only available in Karachi?",
        answer: "Because we do not add chemical preservatives or use high-heat pasteurization, our fresh bottled water requires cold-chain delivery within 30-45 minutes."
      },
      {
        question: "How long will it stay fresh in my fridge?",
        answer: "Keep it sealed in the coldest part of your refrigerator and enjoy within 36 hours for peak freshness and flavor."
      },
      {
        question: "Are there any preservatives in the bottle?",
        answer: "None whatsoever. We use sterile cold bottling techniques straight from freshly cracked young coconuts."
      },
      {
        question: "Can I freeze the bottle for later use?",
        answer: "Yes, you can freeze it for up to 2 weeks. Thaw in the refrigerator before drinking."
      },
      {
        question: "Is this good for workout hydration?",
        answer: "It is the perfect post-workout drink, replenishing fluids and electrolytes faster than plain water or commercial sports drinks."
      }
    ],
    variations: [
      {
        id: "size",
        name: "Size",
        type: "single",
        required: true,
        options: [
          { id: "500", label: "500ml", priceDelta: 0 },
          { id: "1l", label: "1 Litre", priceDelta: 160 }
        ]
      }
    ]
  },
  {
    id: "cw-mint-500",
    categoryId: "bottled-coconut-water",
    name: "Mint Infused Coconut Water",
    image: "https://images.pexels.com/photos/1413469/pexels-photo-1413469.png?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 250,
    unit: "500ml bottle",
    badge: "Refreshing",
    size: "500ml Bottle",
    cityVisibility: "karachi_only",
    inStock: true,
    description: "Pure cold coconut water steeped with hand-crushed garden fresh mint leaves and a squeeze of natural lime. Ultra-refreshing and cooling.",
    howToUse: "Serve ice-cold over crushed ice with a fresh mint sprig for a luxury tropical mocktail experience.",
    benefits: [
      "Natural body cooling properties especially during hot weather",
      "Mint aids in soothing indigestion and relieving bloating",
      "Delivers an invigorating and crisp refreshing herbal flavor",
      "Rich in vitamin C from fresh lime"
    ],
    faqs: [
      {
        question: "Does this contain artificial mint flavoring or syrup?",
        answer: "No! We use real organic garden mint leaves and real lime juice."
      },
      {
        question: "Is it sweet or sour?",
        answer: "It is naturally sweet from the coconut water with a light tangy and zesty mint finish."
      },
      {
        question: "How long can I keep it refrigerated?",
        answer: "Consume within 24-36 hours for optimal taste."
      },
      {
        question: "Is it suitable for diet and fitness routines?",
        answer: "Yes, it has fewer than 70 calories per bottle and zero refined sugars."
      },
      {
        question: "Can I order a 1-litre version?",
        answer: "Yes, select the 1 Litre option from the size dropdown."
      }
    ],
    variations: [
      {
        id: "size",
        name: "Size",
        type: "single",
        required: true,
        options: [
          { id: "500", label: "500ml", priceDelta: 0 },
          { id: "1l", label: "1 Litre", priceDelta: 180 }
        ]
      }
    ]
  },
  {
    id: "fj-mango",
    categoryId: "fresh-juices",
    name: "Cold-Pressed Sindhri Mango Juice",
    image: "https://images.pexels.com/photos/6174874/pexels-photo-6174874.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 320,
    unit: "500ml bottle",
    badge: "Seasonal",
    size: "500ml Bottle",
    cityVisibility: "karachi_only",
    inStock: true,
    description: "Luscious, ripe Sindhri mangoes cold-pressed daily with a splash of pure coconut water. Pure liquid gold with no artificial colors or flavors.",
    howToUse: "Shake vigorously before pouring. Best enjoyed chilled as a morning boost or afternoon sweet indulgence.",
    benefits: [
      "High in Vitamin A and Vitamin C for immune strength and vision",
      "Rich in natural enzymes that support digestion",
      "Made from 100% real tree-ripened Sindhri mangoes"
    ],
    faqs: [
      {
        question: "Is there any added sugar?",
        answer: "We do not add any sugar by default because Sindhri mangoes are naturally sweet. You can select your sugar preference if desired."
      },
      {
        question: "Is water added to dilute the juice?",
        answer: "We never dilute with plain tap water; only a touch of pure coconut water is used for the perfect pouring consistency."
      },
      {
        question: "How long can I store this in the fridge?",
        answer: "Consume within 48 hours of delivery as this contains no chemical preservatives."
      },
      {
        question: "Is this available year-round?",
        answer: "This is a seasonal specialty available during the Pakistani mango season."
      },
      {
        question: "Can I order this for events or parties?",
        answer: "Yes, for large bulk orders please contact our WhatsApp hotline 24 hours in advance."
      }
    ],
    variations: [
      {
        id: "size",
        name: "Size",
        type: "single",
        required: true,
        options: [
          { id: "500", label: "500ml", priceDelta: 0 },
          { id: "1l", label: "1 Litre", priceDelta: 260 }
        ]
      }
    ]
  },
  {
    id: "b-cw6",
    categoryId: "bundles",
    name: "Coconut Water 6-Pack",
    image: "https://images.pexels.com/photos/1413469/pexels-photo-1413469.png?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 1100,
    originalPrice: 1320,
    unit: "6 \xD7 500ml",
    badge: "Save 17%",
    size: "6 \xD7 500ml Bottles (3 Litres Total)",
    cityVisibility: "karachi_only",
    inStock: true,
    description: "Six bottles of pure coconut water at a bundled savings price. Stock your refrigerator with clean, healthy daily hydration for the whole family.",
    howToUse: "Keep all bottles refrigerated upon arrival. Drink one bottle each morning or carry one with you to work or gym.",
    benefits: [
      "Save 17% compared to individual bottle purchases",
      "Convenient ready-to-drink format with resealable caps",
      "Ensures continuous healthy hydration for you and your family"
    ],
    faqs: [
      {
        question: "Can I mix original and mint flavors in the 6-pack?",
        answer: 'Yes! Select the "Flavour Mix" option to receive 3 Original and 3 Mint bottles.'
      },
      {
        question: "How fast is delivery in Karachi?",
        answer: "Our Karachi riders deliver within 30 to 45 minutes of order confirmation."
      },
      {
        question: "Do the bottles come chilled?",
        answer: "Yes, our riders use insulated thermal cooler bags with ice packs to ensure your bottles arrive frosty cold."
      },
      {
        question: "Are the bottles BPA-free?",
        answer: "Yes, we use food-grade, 100% recyclable, BPA-free PET bottles."
      },
      {
        question: "Can I place a recurring weekly subscription?",
        answer: "Yes, reach out via WhatsApp and we will set up automatic scheduled deliveries for your home."
      }
    ]
  },
  {
    id: "x-meat-250",
    categoryId: "extras",
    name: "Fresh Coconut Malai Tub",
    image: "https://images.pexels.com/photos/8995296/pexels-photo-8995296.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    price: 250,
    unit: "250g tub",
    badge: "Fresh Daily",
    size: "250g Sealed Tub",
    cityVisibility: "karachi_only",
    inStock: true,
    description: "Scooped fresh daily from young coconuts: pure, creamy tender malai packaged in a sealed food-safe container. Ready to eat or blend.",
    howToUse: "Enjoy directly with a spoon, top your breakfast oatmeal, blend into protein smoothies, or use in desserts and fruit salads.",
    benefits: [
      "Rich in healthy plant-based fats and energy-dense MCTs",
      "No added sugars, sweeteners, or preservatives",
      "Convenient and zero waste \u2014 no cracking shells at home"
    ],
    faqs: [
      {
        question: "Is the malai sweetened?",
        answer: "No, it has only its natural subtle sweetness directly from the coconut."
      },
      {
        question: "How long can I keep the opened tub in my fridge?",
        answer: "Keep sealed in your refrigerator and consume within 3 days of opening."
      },
      {
        question: "Can I freeze this tub?",
        answer: "Yes, it freezes exceptionally well for up to 30 days."
      },
      {
        question: "Is this suitable for vegan and keto diets?",
        answer: "Absolutely. It is 100% plant-based, raw, and keto-friendly."
      },
      {
        question: "How many coconuts are used to make one 250g tub?",
        answer: "Each tub contains the hand-scooped meat of approximately 3 to 4 fresh coconuts."
      }
    ]
  }
];

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
function loadEnvironmentFile() {
  const file = path2.join(__dirname, ".env");
  if (!fs2.existsSync(file)) return;
  for (const line of fs2.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, "$2");
    process.env[match[1]] = value;
  }
}
loadEnvironmentFile();
var app = express();
var PORT = 3e3;
app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});
var UPLOAD_DIR = path2.join(__dirname, "public", "uploads");
var otpStore = /* @__PURE__ */ new Map();
async function sendVerificationEmail(toEmail, otpCode) {
  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT) || 587;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (!smtpUser || !smtpPass) {
    throw new Error("SMTP credentials are not configured.");
  }
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass
    }
  });
  await transporter.sendMail({
    from: `"Natura Coco Fresh" <${smtpUser}>`,
    to: toEmail,
    subject: "Your Natura Coco Password Reset Verification Code",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #faf9f6;">
        <h2 style="color: #1a4d2e; margin-bottom: 8px;">Natura Coco - Account Security</h2>
        <p style="color: #4a5568; font-size: 14px;">Here is your 6-digit verification code to reset your account password:</p>
        <div style="background: #ffffff; border: 2px dashed #166534; padding: 18px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #166534; border-radius: 12px; margin: 20px 0;">
          ${otpCode}
        </div>
        <p style="color: #718096; font-size: 12px; line-height: 1.5;">This code will expire in 10 minutes. If you did not initiate this request, please safely ignore this email.</p>
      </div>
    `
  });
  console.log(`[EMAIL DISPATCH] Verification email sent to ${toEmail}`);
}
var DEFAULT_SETTINGS = {
  name: BRAND.name,
  logo: BRAND.logo || "/logo.png",
  phone: BRAND.phone,
  whatsapp: BRAND.whatsapp,
  email: BRAND.email,
  about: BRAND.about,
  address: PICKUP_LOCATIONS[0].address,
  freeShippingThreshold: 3e3,
  paymentMethods: DEFAULT_PAYMENT_METHODS,
  googleAnalyticsId: "",
  googleTagManagerId: "",
  googleSiteVerification: "",
  metaPixelId: "",
  tiktokPixelId: "",
  customHeadScript: "",
  trackingEnabled: true
};
var adminTokenSecret = process.env.ADMIN_TOKEN_SECRET || randomBytes(48).toString("base64url");
async function ensureAdminSetup() {
  const existingAdmin = await Admin_default.findOne().select("_id").lean();
  if (existingAdmin) return;
  const email = (process.env.ADMIN_EMAIL || "admin@naturacoco.pk").trim().toLowerCase();
  const generatedPassword = !process.env.ADMIN_INITIAL_PASSWORD;
  if (generatedPassword && process.env.NODE_ENV === "production") {
    throw new Error(
      "Set ADMIN_INITIAL_PASSWORD before starting production for the first time."
    );
  }
  if (!generatedPassword && process.env.ADMIN_INITIAL_PASSWORD.length < 14) {
    throw new Error("ADMIN_INITIAL_PASSWORD must be at least 14 characters.");
  }
  const password = process.env.ADMIN_INITIAL_PASSWORD || randomBytes(24).toString("base64url");
  const admin = {
    id: "admin-" + randomBytes(8).toString("hex"),
    name: "Store Admin",
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    tokenVersion: 0
  };
  await Admin_default.create(admin);
  if (generatedPassword) {
    console.log(`Initial admin account: ${email}`);
    console.log(`One-time initial admin password: ${password}`);
    console.log("Save this password securely. It will not be shown again.");
  }
}
var databaseReady = null;
app.use("/api", async (_req, res, next) => {
  try {
    if (!databaseReady) {
      databaseReady = (async () => {
        await db_default();
        await ensureAdminSetup();
      })().catch((error) => {
        databaseReady = null;
        throw error;
      });
    }
    await databaseReady;
    next();
  } catch (error) {
    console.error("API database initialization failed:", error);
    res.status(503).json({ error: "Database connection unavailable." });
  }
});
function issueAdminToken(admin) {
  const now = Math.floor(Date.now() / 1e3);
  const payload = { sub: admin.id, email: admin.email, exp: now + 12 * 60 * 60, ver: admin.tokenVersion || 0 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", adminTokenSecret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}
function verifyAdminToken(token) {
  const [encoded, suppliedSignature, extra] = token.split(".");
  if (!encoded || !suppliedSignature || extra) return null;
  const expectedSignature = createHmac("sha256", adminTokenSecret).update(encoded).digest();
  let actualSignature;
  try {
    actualSignature = Buffer.from(suppliedSignature, "base64url");
  } catch {
    return null;
  }
  if (actualSignature.length !== expectedSignature.length || !timingSafeEqual(actualSignature, expectedSignature)) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    );
    if (!payload.sub || !payload.email || !Number.isFinite(payload.exp) || !Number.isFinite(payload.ver) || payload.exp <= Date.now() / 1e3) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
async function requireAdmin(req, res, next) {
  const authorization = req.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const session = verifyAdminToken(token);
  if (!session) {
    return res.status(401).json({
      error: "Admin sign-in required. Please sign in again."
    });
  }
  try {
    const admin = await Admin_default.findOne({
      id: session.sub,
      email: session.email
    }).select("tokenVersion").lean();
    if (!admin || (admin.tokenVersion || 0) !== session.ver) {
      return res.status(401).json({
        error: "Admin sign-in required. Please sign in again."
      });
    }
    return next();
  } catch (error) {
    console.error("Admin session verification failed:", error);
    return res.status(500).json({
      error: "Unable to verify admin session."
    });
  }
}
var adminLoginAttempts = /* @__PURE__ */ new Map();
app.post("/api/auth/admin-login", async (req, res) => {
  const address = req.ip || "unknown";
  const now = Date.now();
  const attempts = adminLoginAttempts.get(address);
  if (attempts && attempts.resetAt > now && attempts.count >= 10) {
    return res.status(429).json({
      error: "Too many sign-in attempts. Try again in 15 minutes."
    });
  }
  if (!attempts || attempts.resetAt <= now) {
    adminLoginAttempts.set(address, {
      count: 0,
      resetAt: now + 15 * 60 * 1e3
    });
  }
  try {
    const login = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const adminCount = await Admin_default.countDocuments();
    const admin = login === "admin" && adminCount === 1 ? await Admin_default.findOne().select("+passwordHash").lean() : await Admin_default.findOne({ email: login }).select("+passwordHash").lean();
    if (!admin || !await bcrypt.compare(password, admin.passwordHash)) {
      const current = adminLoginAttempts.get(address);
      current.count += 1;
      return res.status(401).json({
        error: "Email or password is incorrect."
      });
    }
    adminLoginAttempts.delete(address);
    const adminAccount = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      passwordHash: admin.passwordHash,
      createdAt: admin.createdAt,
      tokenVersion: admin.tokenVersion || 0
    };
    return res.json({
      success: true,
      token: issueAdminToken(adminAccount),
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email
      }
    });
  } catch (error) {
    console.error("Admin login failed:", error);
    return res.status(500).json({
      error: "Unable to sign in. Please try again."
    });
  }
});
app.get("/api/auth/admin-session", requireAdmin, async (req, res) => {
  const token = (req.get("authorization") || "").slice(7);
  const session = verifyAdminToken(token);
  if (!session) {
    return res.status(401).json({
      valid: false,
      admin: null
    });
  }
  try {
    const admin = await Admin_default.findOne({
      id: session.sub,
      email: session.email
    }).select("id name email").lean();
    if (!admin) {
      return res.status(401).json({
        valid: false,
        admin: null
      });
    }
    return res.json({
      valid: true,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email
      }
    });
  } catch (error) {
    console.error("Admin session lookup failed:", error);
    return res.status(500).json({
      valid: false,
      admin: null
    });
  }
});
app.get("/api/admins", requireAdmin, async (_req, res) => {
  try {
    const admins = await Admin_default.find().select("id name email createdAt").lean();
    return res.json(
      admins.map(({ id, name, email, createdAt }) => ({
        id,
        name,
        email,
        createdAt
      }))
    );
  } catch (error) {
    console.error("Admin list lookup failed:", error);
    return res.status(500).json({
      error: "Unable to load admin accounts."
    });
  }
});
app.post("/api/admins", requireAdmin, async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const name = String(req.body.name || "Store Admin").trim();
  if (!email.includes("@") || password.length < 14) {
    return res.status(400).json({
      error: "Provide a valid email and a password of at least 14 characters."
    });
  }
  try {
    const existingAdmin = await Admin_default.findOne({ email }).select("_id");
    if (existingAdmin) {
      return res.status(409).json({
        error: "An admin account already exists for this email."
      });
    }
    const admin = {
      id: "admin-" + randomBytes(8).toString("hex"),
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      tokenVersion: 0
    };
    await Admin_default.create(admin);
    return res.status(201).json({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      createdAt: admin.createdAt
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11e3) {
      return res.status(409).json({
        error: "An admin account already exists for this email."
      });
    }
    console.error("Admin creation failed:", error);
    return res.status(500).json({
      error: "Unable to create admin account."
    });
  }
});
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "1y", immutable: true }));
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, timestamp: Date.now() });
});
app.post("/api/uploads", requireAdmin, (req, res) => {
  try {
    const dataUrl = String(req.body.dataUrl || "");
    if (!dataUrl) return res.status(400).json({ error: "Image data is required." });
    const url = saveImageDataUrl(dataUrl, UPLOAD_DIR);
    if (url === dataUrl) return res.status(400).json({ error: "Please upload an image file." });
    return res.status(201).json({ url });
  } catch (err) {
    const status = err instanceof RangeError ? 413 : 400;
    return res.status(status).json({ error: err instanceof Error ? err.message : "Image upload failed." });
  }
});
app.get("/api/settings", async (_req, res) => {
  try {
    let settings = await Settings_default.findOne().select("-_id -__v -createdAt -updatedAt").lean();
    if (!settings) {
      const created = await Settings_default.create(DEFAULT_SETTINGS);
      settings = created.toObject();
    }
    return res.json(settings);
  } catch (error) {
    console.error("Failed to fetch store settings:", error);
    return res.status(500).json({
      error: "Failed to load store settings."
    });
  }
});
app.put("/api/settings", requireAdmin, async (req, res) => {
  try {
    const updates = { ...req.body };
    if (typeof updates.logo === "string") {
      updates.logo = saveImageDataUrl(updates.logo, UPLOAD_DIR);
    }
    const settings = await Settings_default.findOneAndUpdate(
      {},
      { $set: updates },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    ).select("-_id -__v -createdAt -updatedAt").lean();
    return res.json(settings);
  } catch (error) {
    console.error("Failed to update store settings:", error);
    return res.status(500).json({
      error: "Failed to save store settings."
    });
  }
});
app.get("/api/categories", async (_req, res) => {
  try {
    const categories = await Category_default.find().select("-_id -__v").lean();
    res.json(categories);
  } catch (error) {
    console.error("Failed to fetch categories:", error);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});
app.post("/api/categories", requireAdmin, async (req, res) => {
  try {
    const cat = req.body;
    if (typeof cat.emoji === "string") {
      cat.emoji = saveImageDataUrl(cat.emoji, UPLOAD_DIR);
    }
    if (!cat.id) {
      cat.id = cat.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "cat-" + Date.now();
    }
    const existingCategory = await Category_default.findOne({ id: cat.id });
    if (existingCategory) {
      cat.id = `${cat.id}-${Date.now().toString().slice(-4)}`;
    }
    const savedCategory = await Category_default.create(cat);
    const categoryResponse = savedCategory.toObject();
    delete categoryResponse._id;
    delete categoryResponse.__v;
    res.status(201).json(categoryResponse);
  } catch (error) {
    console.error("Failed to create category:", error);
    res.status(500).json({ error: "Failed to create category" });
  }
});
app.put("/api/categories", requireAdmin, async (req, res) => {
  try {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: "Expected array of categories" });
    }
    const categories = req.body.map((category) => ({
      ...category,
      emoji: typeof category.emoji === "string" ? saveImageDataUrl(category.emoji, UPLOAD_DIR) : category.emoji
    }));
    await Category_default.bulkWrite(
      categories.map((category) => ({
        updateOne: {
          filter: { id: category.id },
          update: { $set: category },
          upsert: true
        }
      }))
    );
    const updatedCategories = await Category_default.find().select("-_id -__v").lean();
    res.json(updatedCategories);
  } catch (error) {
    console.error("Failed to update categories:", error);
    res.status(500).json({ error: "Failed to update categories" });
  }
});
app.put("/api/categories/:id", requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = { ...req.body };
    if (typeof updates.emoji === "string") {
      updates.emoji = saveImageDataUrl(updates.emoji, UPLOAD_DIR);
    }
    delete updates._id;
    delete updates.__v;
    const updatedCategory = await Category_default.findOneAndUpdate(
      { id },
      { ...updates, id },
      { returnDocument: "after", runValidators: true }
    ).select("-_id -__v").lean();
    if (!updatedCategory) {
      return res.status(404).json({ error: "Category not found" });
    }
    res.json(updatedCategory);
  } catch (error) {
    console.error("Failed to update category:", error);
    res.status(500).json({ error: "Failed to update category" });
  }
});
app.delete("/api/categories/:id", requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const result = await Product_default.updateMany(
      { categoryId: id },
      { $set: { categoryId: "no-category" } }
    );
    const deletedCategory = await Category_default.findOneAndDelete({ id });
    if (!deletedCategory) {
      return res.status(404).json({ error: "Category not found" });
    }
    res.json({
      success: true,
      id,
      reassignedCount: result.modifiedCount
    });
  } catch (error) {
    console.error("Failed to delete category:", error);
    res.status(500).json({ error: "Failed to delete category" });
  }
});
app.get("/api/products", async (_req, res) => {
  try {
    const products = await Product_default.find().select("-_id -__v").lean();
    res.json(products);
  } catch (error) {
    console.error("Failed to fetch products:", error);
    res.status(500).json({ error: "Failed to fetch products" });
  }
});
app.post("/api/products", requireAdmin, async (req, res) => {
  try {
    const newProduct = req.body;
    if (typeof newProduct.image === "string") {
      newProduct.image = saveImageDataUrl(newProduct.image, UPLOAD_DIR);
    }
    if (!newProduct.id) {
      newProduct.id = "p-" + Date.now();
    }
    if (!newProduct.benefits) newProduct.benefits = [];
    if (!newProduct.faqs) newProduct.faqs = [];
    if (!newProduct.cityVisibility) newProduct.cityVisibility = "nationwide";
    if (newProduct.inStock === void 0) newProduct.inStock = true;
    const savedProduct = await Product_default.create(newProduct);
    const productResponse = savedProduct.toObject();
    delete productResponse._id;
    delete productResponse.__v;
    res.status(201).json(productResponse);
  } catch (error) {
    console.error("Failed to create product:", error);
    res.status(500).json({ error: "Failed to create product" });
  }
});
app.put("/api/products/:id", requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = { ...req.body };
    if (typeof updates.image === "string") {
      updates.image = saveImageDataUrl(updates.image, UPLOAD_DIR);
    }
    delete updates._id;
    delete updates.__v;
    const updatedProduct = await Product_default.findOneAndUpdate(
      { id },
      { ...updates, id },
      { returnDocument: "after", runValidators: true }
    ).select("-_id -__v").lean();
    if (!updatedProduct) {
      return res.status(404).json({ error: "Product not found" });
    }
    return res.json(updatedProduct);
  } catch (error) {
    console.error("Failed to update product:", error);
    return res.status(500).json({ error: "Failed to update product" });
  }
});
app.delete("/api/products/:id", requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const deletedProduct = await Product_default.findOneAndDelete({ id });
    if (!deletedProduct) {
      return res.status(404).json({ error: "Product not found" });
    }
    return res.json({ success: true, id });
  } catch (error) {
    console.error("Failed to delete product:", error);
    return res.status(500).json({ error: "Failed to delete product" });
  }
});
app.get("/api/banners", async (_req, res) => {
  try {
    const banners = await Banner_default.find().select("-_id -__v").lean();
    res.json(banners);
  } catch (error) {
    console.error("Failed to fetch banners:", error);
    res.status(500).json({ error: "Failed to fetch banners" });
  }
});
app.put("/api/banners", requireAdmin, async (req, res) => {
  try {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: "Expected array of slides" });
    }
    const banners = req.body.map((slide) => ({
      ...slide,
      image: typeof slide.image === "string" ? saveImageDataUrl(slide.image, UPLOAD_DIR) : slide.image
    }));
    if (banners.length > 0) {
      await Banner_default.bulkWrite(
        banners.map((banner) => ({
          updateOne: {
            filter: { id: banner.id },
            update: { $set: banner },
            upsert: true
          }
        }))
      );
    }
    await Banner_default.deleteMany({
      id: { $nin: banners.map((banner) => banner.id) }
    });
    const updatedBanners = await Banner_default.find().select("-_id -__v").lean();
    res.json(updatedBanners);
  } catch (error) {
    console.error("Failed to update banners:", error);
    res.status(500).json({ error: "Failed to update banners" });
  }
});
app.put("/api/banners/:id", requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = { ...req.body };
    if (typeof updates.image === "string") {
      updates.image = saveImageDataUrl(updates.image, UPLOAD_DIR);
    }
    delete updates._id;
    delete updates.__v;
    const updatedBanner = await Banner_default.findOneAndUpdate(
      { id },
      { ...updates, id },
      { returnDocument: "after", runValidators: true }
    ).select("-_id -__v").lean();
    if (!updatedBanner) {
      return res.status(404).json({ error: "Banner not found" });
    }
    res.json(updatedBanner);
  } catch (error) {
    console.error("Failed to update banner:", error);
    res.status(500).json({ error: "Failed to update banner" });
  }
});
app.get("/api/orders", requireAdmin, async (_req, res) => {
  try {
    const orders = await Order_default.find().select("-_id -__v").sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (error) {
    console.error("Failed to fetch orders:", error);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
});
app.get("/api/orders/:ref", requireAdmin, async (req, res) => {
  try {
    const order = await Order_default.findOne({ ref: req.params.ref }).select("-_id -__v").lean();
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }
    res.json(order);
  } catch (error) {
    console.error("Failed to fetch order:", error);
    res.status(500).json({ error: "Failed to fetch order" });
  }
});
app.post("/api/orders", async (req, res) => {
  try {
    const order = { ...req.body };
    if (Array.isArray(order.items)) {
      order.items = order.items.map((item) => ({
        ...item,
        image: typeof item.image === "string" ? saveImageDataUrl(item.image, UPLOAD_DIR) : item.image
      }));
    }
    if (!order.ref) {
      order.ref = "NC-" + Math.floor(1e5 + Math.random() * 9e5);
    }
    if (!order.placedAt) {
      order.placedAt = (/* @__PURE__ */ new Date()).toLocaleString("en-PK", {
        dateStyle: "medium",
        timeStyle: "short"
      });
    }
    if (!order.stage) {
      order.stage = "placed";
    }
    const savedOrder = await Order_default.create(order);
    const orderTotal = Number(order.total) || 0;
    const cleanOrderPhone = (order.phone || "").replace(/\D/g, "");
    let customer = null;
    if (order.customerId) {
      customer = await Customer_default.findOne({ id: order.customerId });
    }
    if (!customer && order.customerEmail) {
      customer = await Customer_default.findOne({
        email: String(order.customerEmail).trim().toLowerCase()
      });
    }
    if (!customer && cleanOrderPhone.length >= 7) {
      const customers = await Customer_default.find();
      customer = customers.find((c) => {
        const cleanCustPhone = (c.phone || "").replace(/\D/g, "");
        return cleanCustPhone.length >= 7 && (cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) || cleanCustPhone.endsWith(cleanOrderPhone.slice(-7)));
      }) || null;
    }
    if (customer) {
      customer.totalOrders = (customer.totalOrders || 0) + 1;
      customer.totalSpent = (customer.totalSpent || 0) + orderTotal;
      if (order.address && !customer.address) {
        customer.address = order.address;
      }
      await customer.save();
    }
    const response = savedOrder.toObject();
    delete response._id;
    delete response.__v;
    res.status(201).json(response);
  } catch (error) {
    console.error("Failed to create order:", error);
    res.status(500).json({ error: "Failed to create order" });
  }
});
app.put("/api/orders/:ref", requireAdmin, async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates._id;
    delete updates.__v;
    delete updates.ref;
    if (Array.isArray(updates.items)) {
      updates.items = updates.items.map((item) => ({
        ...item,
        image: typeof item.image === "string" ? saveImageDataUrl(item.image, UPLOAD_DIR) : item.image
      }));
    }
    const updatedOrder = await Order_default.findOneAndUpdate(
      { ref: req.params.ref },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    ).select("-_id -__v").lean();
    if (!updatedOrder) {
      return res.status(404).json({ error: "Order not found" });
    }
    res.json(updatedOrder);
  } catch (error) {
    console.error("Failed to update order:", error);
    res.status(500).json({ error: "Failed to update order" });
  }
});
app.put("/api/orders/:ref/status", requireAdmin, async (req, res) => {
  try {
    const { stage } = req.body;
    const updatedOrder = await Order_default.findOneAndUpdate(
      { ref: req.params.ref },
      { $set: { stage } },
      { returnDocument: "after", runValidators: true }
    ).select("-_id -__v").lean();
    if (!updatedOrder) {
      return res.status(404).json({ error: "Order not found" });
    }
    res.json(updatedOrder);
  } catch (error) {
    console.error("Failed to update order status:", error);
    res.status(500).json({ error: "Failed to update order status" });
  }
});
app.delete("/api/orders/:ref", requireAdmin, async (req, res) => {
  try {
    const deletedOrder = await Order_default.findOneAndDelete({
      ref: req.params.ref
    });
    if (!deletedOrder) {
      return res.status(404).json({ error: "Order not found" });
    }
    res.json({ success: true, ref: req.params.ref });
  } catch (error) {
    console.error("Failed to delete order:", error);
    res.status(500).json({ error: "Failed to delete order" });
  }
});
app.get("/api/customers", requireAdmin, async (_req, res) => {
  try {
    const customers = await Customer_default.find().select("-_id -__v -passwordHash").lean();
    res.json(customers);
  } catch (error) {
    console.error("Failed to fetch customers:", error);
    res.status(500).json({ error: "Failed to fetch customers" });
  }
});
app.post("/api/customers", async (req, res) => {
  try {
    const customer = { ...req.body };
    if (!customer.id) {
      customer.id = "cust-" + Date.now();
    }
    if (!customer.registeredAt) {
      customer.registeredAt = (/* @__PURE__ */ new Date()).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    }
    if (!customer.status) customer.status = "active";
    if (customer.totalOrders === void 0) customer.totalOrders = 0;
    if (customer.totalSpent === void 0) customer.totalSpent = 0;
    const password = (customer.password || "123456").trim();
    customer.email = (customer.email || "").trim().toLowerCase();
    customer.phone = (customer.phone || "").trim();
    if (!customer.email || !customer.name || !customer.phone) {
      return res.status(400).json({
        error: "Name, email and phone are required."
      });
    }
    const existingCustomer = await Customer_default.findOne({
      email: customer.email
    });
    if (existingCustomer) {
      return res.status(400).json({
        error: "This email is already registered."
      });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const savedCustomer = await Customer_default.create({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      passwordHash,
      city: customer.city,
      address: customer.address,
      registeredAt: customer.registeredAt,
      totalOrders: customer.totalOrders,
      totalSpent: customer.totalSpent,
      status: customer.status,
      notes: customer.notes
    });
    const customerResponse = savedCustomer.toObject();
    delete customerResponse._id;
    delete customerResponse.__v;
    delete customerResponse.passwordHash;
    res.status(201).json(customerResponse);
  } catch (error) {
    console.error("Failed to create customer:", error);
    res.status(500).json({ error: "Failed to create customer" });
  }
});
app.put("/api/customers/:id", requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = { ...req.body };
    const existingCustomer = await Customer_default.findOne({ id });
    if (!existingCustomer) {
      return res.status(404).json({ error: "Customer not found" });
    }
    if (updates.email) {
      updates.email = updates.email.trim().toLowerCase();
      const duplicateEmail = await Customer_default.findOne({
        email: updates.email,
        id: { $ne: id }
      });
      if (duplicateEmail) {
        return res.status(400).json({
          error: "This email is already registered."
        });
      }
    }
    if (updates.phone) {
      updates.phone = updates.phone.trim();
    }
    const newPassword = typeof updates.password === "string" ? updates.password.trim() : "";
    delete updates.password;
    delete updates.passwordHash;
    delete updates._id;
    delete updates.__v;
    delete updates.id;
    const updateFields = { ...updates };
    if (newPassword) {
      updateFields.passwordHash = await bcrypt.hash(newPassword, 12);
    }
    const updatedCustomer = await Customer_default.findOneAndUpdate(
      { id },
      { $set: updateFields },
      { returnDocument: "after", runValidators: true }
    ).select("-_id -__v -passwordHash").lean();
    res.json(updatedCustomer);
  } catch (error) {
    console.error("Failed to update customer:", error);
    res.status(500).json({ error: "Failed to update customer" });
  }
});
app.delete("/api/customers/:id", requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const deletedCustomer = await Customer_default.findOneAndDelete({ id });
    if (!deletedCustomer) {
      return res.status(404).json({ error: "Customer not found" });
    }
    res.json({ success: true, id });
  } catch (error) {
    console.error("Failed to delete customer:", error);
    res.status(500).json({ error: "Failed to delete customer" });
  }
});
app.post("/api/auth/customer-login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        error: "Email/Mobile and password are required."
      });
    }
    const loginId = String(email).trim().toLowerCase();
    const rawDigits = String(email).trim().replace(/\D/g, "");
    const customer = await Customer_default.findOne({
      $or: [
        { email: loginId },
        ...rawDigits.length >= 7 ? [{ phone: { $regex: rawDigits.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$" } }] : []
      ]
    }).select("+passwordHash");
    if (!customer) {
      return res.status(404).json({
        error: "No account found with this email or mobile number."
      });
    }
    if (customer.status === "blocked") {
      return res.status(403).json({
        error: "This customer account has been suspended by store admin."
      });
    }
    const passwordMatches = await bcrypt.compare(
      String(password).trim(),
      customer.passwordHash
    );
    if (!passwordMatches) {
      return res.status(401).json({
        error: "Incorrect password. Please verify and try again."
      });
    }
    const customerResponse = customer.toObject();
    delete customerResponse._id;
    delete customerResponse.__v;
    delete customerResponse.passwordHash;
    res.json({ success: true, customer: customerResponse });
  } catch (error) {
    console.error("Customer login failed:", error);
    res.status(500).json({ error: "Customer login failed" });
  }
});
app.post("/api/auth/forgot-password/request-otp", async (req, res) => {
  const { email, role } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email address is required." });
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (role === "admin") {
    const adminExists = await Admin_default.exists({
      email: normalizedEmail
    });
    if (!adminExists) {
      return res.status(404).json({
        error: "No admin account found with this email address."
      });
    }
  } else {
    const customer = await Customer_default.findOne({
      email: normalizedEmail
    });
    if (!customer) {
      return res.status(404).json({
        error: "No customer account registered with this email."
      });
    }
  }
  const otp = randomInt(1e5, 1e6).toString();
  const expiresAt = Date.now() + 10 * 60 * 1e3;
  try {
    await sendVerificationEmail(normalizedEmail, otp);
    otpStore.set(normalizedEmail, {
      otp,
      expiresAt,
      role: role === "admin" ? "admin" : "customer"
    });
    return res.json({
      success: true,
      message: `A 6-digit verification code has been dispatched to ${normalizedEmail}. Please check your inbox and spam folder.`
    });
  } catch (error) {
    console.error("[EMAIL ERROR] OTP email dispatch failed:", error);
    return res.status(500).json({
      error: "Unable to send verification email. Please try again later."
    });
  }
});
app.post("/api/auth/forgot-password/verify-reset", async (req, res) => {
  const { email, otp, newPassword, role } = req.body;
  if (!email || !otp || !newPassword) {
    return res.status(400).json({ error: "Email, OTP code, and new password are required." });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const cached = otpStore.get(normalizedEmail);
  if (!cached) {
    return res.status(400).json({ error: "No pending reset code found for this email. Please request a new code." });
  }
  if (Date.now() > cached.expiresAt) {
    otpStore.delete(normalizedEmail);
    return res.status(400).json({ error: "Verification code has expired. Please request a new code." });
  }
  if (cached.otp !== otp.trim()) {
    return res.status(400).json({ error: "Invalid verification code. Please check and try again." });
  }
  if (cached.role === "admin") {
    const passwordHash = await bcrypt.hash(
      String(newPassword).trim(),
      12
    );
    const updatedAdmin = await Admin_default.findOneAndUpdate(
      { email: normalizedEmail },
      {
        $set: { passwordHash },
        $inc: { tokenVersion: 1 }
      },
      { returnDocument: "after", runValidators: true }
    );
    if (!updatedAdmin) {
      return res.status(404).json({
        error: "Admin account not found."
      });
    }
    otpStore.delete(normalizedEmail);
    return res.json({
      success: true,
      message: "Admin password has been reset successfully!"
    });
  } else {
    const passwordHash = await bcrypt.hash(
      String(newPassword).trim(),
      12
    );
    const updatedCustomer = await Customer_default.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: { passwordHash } },
      { returnDocument: "after", runValidators: true }
    );
    if (!updatedCustomer) {
      return res.status(404).json({
        error: "Customer account not found."
      });
    }
    otpStore.delete(normalizedEmail);
    return res.json({
      success: true,
      message: "Your password has been reset successfully! You can now sign in."
    });
  }
});
app.post("/api/reset", requireAdmin, async (_req, res) => {
  const session = await Product_default.db.startSession();
  try {
    await session.withTransaction(async () => {
      await Product_default.deleteMany({}, { session });
      await Product_default.insertMany(INITIAL_PRODUCTS, { session });
      await Category_default.deleteMany({}, { session });
      await Category_default.insertMany(CATEGORIES, { session });
    });
    return res.json({
      success: true,
      message: "Products and categories restored to factory defaults."
    });
  } catch (error) {
    console.error("Catalog factory reset failed:", error);
    return res.status(500).json({
      success: false,
      error: "Unable to reset catalog data. No changes were committed."
    });
  } finally {
    await session.endSession();
  }
});
app.use("/api", (err, _req, res, next) => {
  if (!err) return next();
  if (err.type === "entity.too.large" || err.status === 413) {
    return res.status(413).json({ error: "Uploaded image or request payload is too large. Please use a smaller photo." });
  }
  if (err.status === 400) {
    return res.status(400).json({ error: "Invalid request payload." });
  }
  return res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, host: "0.0.0.0", port: PORT },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path2.join(__dirname, "dist")));
    app.get("*", (_req, res) => {
      res.sendFile(path2.join(__dirname, "dist", "index.html"));
    });
  }
  await db_default();
  await ensureAdminSetup();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`> Natural Coco Fullstack Server running on http://localhost:${PORT}`);
  });
}
if (!process.env.VERCEL) {
  startServer();
}
var server_default = app;
export {
  server_default as default
};
