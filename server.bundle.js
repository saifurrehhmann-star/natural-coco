// server.ts
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

// src/data.ts
var CITIES = [
  { id: "karachi", name: "Karachi", province: "Sindh", deliveryFee: 149, deliveryEta: "30\u201345 min", karachiOnly: true },
  { id: "lahore", name: "Lahore", province: "Punjab", deliveryFee: 349, deliveryEta: "2\u20133 days", karachiOnly: false },
  { id: "islamabad", name: "Islamabad", province: "ICT", deliveryFee: 349, deliveryEta: "2\u20133 days", karachiOnly: false },
  { id: "rawalpindi", name: "Rawalpindi", province: "Punjab", deliveryFee: 349, deliveryEta: "2\u20133 days", karachiOnly: false },
  { id: "faisalabad", name: "Faisalabad", province: "Punjab", deliveryFee: 399, deliveryEta: "2\u20133 days", karachiOnly: false },
  { id: "multan", name: "Multan", province: "Punjab", deliveryFee: 399, deliveryEta: "3\u20134 days", karachiOnly: false },
  { id: "peshawar", name: "Peshawar", province: "KP", deliveryFee: 449, deliveryEta: "3\u20134 days", karachiOnly: false },
  { id: "quetta", name: "Quetta", province: "Balochistan", deliveryFee: 499, deliveryEta: "3\u20134 days", karachiOnly: false }
];
var DELIVERY_CITIES = CITIES.filter((city) => city.id === "karachi");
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
  { id: "fresh-coconuts", name: "Fresh Coconuts", tagline: "Sourced fresh, delivered across Karachi", nationwide: false, emoji: "coconut" },
  { id: "bottled-coconut-water", name: "Bottled Coconut Water", tagline: "Pure, chilled, no preservatives", nationwide: false, emoji: "bottle" },
  { id: "fresh-juices", name: "Fresh Natural Juices", tagline: "Cold-pressed daily in Karachi", nationwide: false, emoji: "juice" },
  { id: "bundles", name: "Bundles & Combos", tagline: "Save more on multi-packs", nationwide: false, emoji: "bundle" },
  { id: "extras", name: "Extras & Add-ons", tagline: "Little treats to complete your order", nationwide: false, emoji: "extra" }
];
var BRAND = {
  name: "Natura Coco",
  logo: "/logo.png",
  phone: "+92 322 8767303",
  whatsapp: "+92 322 8767303",
  email: "hello@naturacoco.pk",
  about: "Pure Nature, Real Hydration. 100% farm-fresh coconuts & natural cold-pressed juices delivered fresh and chilled to your doorstep."
};

// src/paymentMethods.ts
var DEFAULT_PAYMENT_METHODS = [
  {
    id: "bykea",
    title: "Option 1 \u2014 Same-Day Delivery (Bykea)",
    label: "Advance Payment",
    details: [
      "Delivery within 45 minutes",
      "Delivery charges confirmed after order placement",
      "Payment to be made online in Advance"
    ],
    extraTitle: "Bank Details:",
    extraDetails: [
      "Meezan Bank Ltd",
      "Account title: Natura Coco",
      "Account No: 10480113260342",
      "IBAN: PK08MEZN0010480113260342"
    ],
    deliveryFee: null,
    paymentStatus: "Advance Payment Needed",
    orderMethod: "Same-Day Delivery - Via Bykea (Advance Payment)",
    etaKarachi: "Same-Day Via Bykea",
    enabled: true
  },
  {
    id: "cod",
    title: "Option 2 \u2014 Cash on Delivery (COD)",
    label: "Pay on Delivery",
    details: [
      "Order received before 11.00 am deliver on Same day",
      "Orders received after 11.00 am deliver on Next Day",
      "Delivery charges Rs. 200",
      "Pay when you receive the parcel."
    ],
    deliveryFee: 200,
    paymentStatus: "Pending on Delivery (COD)",
    orderMethod: "Cash on Delivery (COD) - Karachi",
    etaKarachi: "Same-Day / Next-Day Delivery",
    enabled: true
  }
];

// src/pricing.ts
var VOUCHERS = {
  COCO10: 0.1
};
function normalizeVoucher(code) {
  const value = String(code || "").trim().toUpperCase();
  return value && value in VOUCHERS ? value : null;
}
function resolvePaymentMethods(settings) {
  const saved = settings?.paymentMethods;
  return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_PAYMENT_METHODS;
}
function enabledPaymentMethods(settings) {
  return resolvePaymentMethods(settings).filter((method) => method.enabled);
}
function computePricing({
  subtotal,
  method,
  isPickup,
  freeShippingThreshold = 0,
  voucherCode
}) {
  const voucher = normalizeVoucher(voucherCode);
  const discount = voucher ? Math.round(subtotal * VOUCHERS[voucher]) : 0;
  const tax = 0;
  const feePending = !isPickup && (method?.deliveryFee === null || method?.deliveryFee === void 0) && !!method;
  const baseFee = isPickup || feePending ? 0 : Math.max(0, Number(method?.deliveryFee) || 0);
  const freeShipping = baseFee > 0 && freeShippingThreshold > 0 && subtotal >= freeShippingThreshold;
  const deliveryFee = freeShipping ? 0 : baseFee;
  const total = Math.max(0, subtotal + deliveryFee - discount);
  return { subtotal, discount, voucherCode: voucher, tax, deliveryFee, feePending, freeShipping, total };
}
function cartItemUnitPrice(item) {
  return item.basePrice + item.variations.reduce((sum, v) => sum + (Number(v.priceDelta) || 0), 0);
}
function cartItemLineTotal(item) {
  return cartItemUnitPrice(item) * item.quantity;
}
function cartTotal(items) {
  return items.reduce((sum, item) => sum + cartItemLineTotal(item), 0);
}
function cartKey(productId, variations) {
  const v = variations.map((x) => `${x.groupId}:${x.optionId}`).sort().join("|");
  return `${productId}__${v}`;
}
var OrderValidationError = class extends Error {
};
function buildOrderItems(requested, products) {
  if (!Array.isArray(requested) || requested.length === 0) {
    throw new OrderValidationError("Your cart is empty.");
  }
  if (requested.length > 50) {
    throw new OrderValidationError("Too many different items in one order.");
  }
  return requested.map((line) => {
    const product = products.find((p) => p.id === String(line?.productId));
    if (!product) {
      throw new OrderValidationError("An item in your cart is no longer available. Please remove it and try again.");
    }
    if (product.inStock === false) {
      throw new OrderValidationError(`"${product.name}" is currently out of stock.`);
    }
    const quantity = Math.floor(Number(line.quantity));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 99) {
      throw new OrderValidationError(`Please choose a quantity between 1 and 99 for "${product.name}".`);
    }
    const groups = product.variations || [];
    const chosen = Array.isArray(line.variations) ? line.variations : [];
    const variations = [];
    for (const choice of chosen) {
      const group = groups.find((g) => g.id === String(choice?.groupId));
      const option = group?.options.find((o) => o.id === String(choice?.optionId));
      if (!group || !option) {
        throw new OrderValidationError(`An option selected for "${product.name}" is no longer available. Please re-add it to your cart.`);
      }
      if (group.type === "single" && variations.some((v) => v.groupId === group.id)) {
        throw new OrderValidationError(`Please choose only one ${group.name} for "${product.name}".`);
      }
      if (!variations.some((v) => v.groupId === group.id && v.optionId === option.id)) {
        variations.push({ groupId: group.id, groupName: group.name, optionId: option.id, label: option.label, priceDelta: option.priceDelta });
      }
    }
    for (const group of groups) {
      if (group.required && group.options.length > 0 && !variations.some((v) => v.groupId === group.id)) {
        throw new OrderValidationError(`Please choose a ${group.name} for "${product.name}".`);
      }
    }
    return {
      key: cartKey(product.id, variations),
      productId: product.id,
      name: product.name,
      image: product.image,
      basePrice: product.price,
      variations,
      quantity
    };
  });
}
function isKarachiLocation(location) {
  return location.mode === "pickup" || location.coverage === "karachi" || location.cityId === "karachi";
}
function isProductVisibleInLocation(product, location) {
  if (product.inStock === false) return false;
  const isKarachi = isKarachiLocation(location);
  if (product.cityVisibility === "nationwide") return true;
  if (product.cityVisibility === "karachi_only") return isKarachi;
  if (product.cityVisibility === "custom") {
    const allowed = product.allowedCityIds || [];
    if (isKarachi) return allowed.includes("karachi");
    if (location.coverage === "nationwide" || !location.cityId) return allowed.some((id) => id !== "karachi");
    return allowed.includes(location.cityId);
  }
  if (product.categoryId === "fresh-coconuts") return true;
  return isKarachi;
}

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
    badge: "Karachi",
    size: "Pack of 6 (Approx. 1.8L - 2.2L total water)",
    cityVisibility: "karachi_only",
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
        question: "How do you deliver fresh coconuts without damage?",
        answer: "We pack our coconuts in heavy-duty ventilated crates with protective padding, so they arrive at your Karachi doorstep undamaged and fresh."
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
    badge: "Karachi",
    size: "Pack of 9 Medium-Large Coconuts",
    cityVisibility: "karachi_only",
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
        question: "Which areas do you deliver this to?",
        answer: "We currently deliver across Karachi only. Pick your Karachi area when you place the order."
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
    cityVisibility: "karachi_only",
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
        question: "How fast is delivery for this box?",
        answer: "Same-day delivery is available via Bykea. With Cash on Delivery, orders received before 11:00 am are delivered the same day and later orders the next day."
      },
      {
        question: "Is Cash on Delivery available?",
        answer: "Yes! Cash on Delivery is available across Karachi."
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

// src/utils/promiseStrip.ts
var PROMISE_STRIP_SIZE = 3;
var PROMISE_STRIP_MAX_LENGTH = 80;

// src/utils/storeHours.ts
var DEFAULT_STORE_HOURS = {
  enabled: false,
  open: "11:00",
  close: "00:30",
  closedNow: false,
  closedMessage: ""
};
var TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
function isValidTime(value) {
  return typeof value === "string" && TIME.test(value);
}
function toMinutes(value) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}
function pakistanMinutes(now = /* @__PURE__ */ new Date()) {
  return (now.getUTCHours() * 60 + now.getUTCMinutes() + 5 * 60) % (24 * 60);
}
function formatTime(value) {
  if (!isValidTime(value)) return value;
  const [h, m] = value.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}
function resolveStoreHours(hours) {
  return { ...DEFAULT_STORE_HOURS, ...hours || {} };
}
function isStoreOpen(hours, now = /* @__PURE__ */ new Date()) {
  const h = resolveStoreHours(hours);
  if (h.closedNow) return false;
  if (!h.enabled || !isValidTime(h.open) || !isValidTime(h.close)) return true;
  const open = toMinutes(h.open);
  const close = toMinutes(h.close);
  if (open === close) return true;
  const current = pakistanMinutes(now);
  return open < close ? current >= open && current < close : current >= open || current < close;
}
var SHIFT_OFF_MESSAGE = "We are not taking any orders right now, please try after some time.";
function storeClosedMessage(hours) {
  const h = resolveStoreHours(hours);
  if (h.closedNow) return SHIFT_OFF_MESSAGE;
  if (h.closedMessage?.trim()) return h.closedMessage.trim();
  if (h.enabled && isValidTime(h.open) && isValidTime(h.close) && h.open !== h.close) {
    return `Store closed \u2014 we take orders daily from ${formatTime(h.open)} to ${formatTime(h.close)}.`;
  }
  return "Store closed \u2014 we are not taking orders right now. Please check back soon.";
}

// server/images.ts
import { createHash } from "node:crypto";

// server/models/Image.ts
import mongoose, { Schema, model } from "mongoose";
var imageSchema = new Schema(
  {
    _id: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true }
  },
  { timestamps: true, versionKey: false }
);
var ImageModel = mongoose.models.Image || model("Image", imageSchema);
var Image_default = ImageModel;

// server/images.ts
var IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg"
};
var MAX_IMAGE_BYTES = 8 * 1024 * 1024;
var ImageUploadError = class extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
  status;
};
async function saveImageDataUrl(value) {
  if (typeof value !== "string" || !value.startsWith("data:")) return value;
  const match = value.match(/^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) throw new ImageUploadError("Unsupported or invalid image data.");
  const mime = match[1].toLowerCase();
  const extension = IMAGE_TYPES[mime];
  if (!extension) {
    throw new ImageUploadError("Please upload a JPG, PNG, WebP, GIF, AVIF or SVG image.");
  }
  const bytes = Buffer.from(match[2], "base64");
  if (!bytes.length) throw new ImageUploadError("The uploaded image is empty.");
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new ImageUploadError("Image is too large. Maximum upload size is 8 MB.", 413);
  }
  const digest = createHash("sha256").update(bytes).digest("hex");
  await Image_default.updateOne(
    { _id: digest },
    { $setOnInsert: { _id: digest, mime, size: bytes.length, data: bytes } },
    { upsert: true }
  );
  return `/api/images/${digest}.${extension}`;
}

// server/db.ts
import dns from "node:dns";
import mongoose2 from "mongoose";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
var connectionPromise = null;
var connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI;
  if (!mongoURI) {
    throw new Error("MONGODB_URI is missing in environment variables.");
  }
  if (mongoose2.connection.readyState === 1) {
    return;
  }
  if (!connectionPromise) {
    connectionPromise = mongoose2.connect(mongoURI).then(() => {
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
import mongoose3, { Schema as Schema2, model as model2 } from "mongoose";
var faqSchema = new Schema2(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true }
  },
  { _id: false }
);
var variationOptionSchema = new Schema2(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    priceDelta: { type: Number, required: true }
  },
  { _id: false }
);
var variationGroupSchema = new Schema2(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["single", "multi"], required: true },
    required: { type: Boolean, required: true },
    options: { type: [variationOptionSchema], default: [] }
  },
  { _id: false }
);
var productSchema = new Schema2(
  {
    id: { type: String, required: true, unique: true },
    categoryId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    image: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    unit: String,
    badge: String,
    description: { type: String, default: "" },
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
      // Single source of truth for city ids: src/data.ts
      enum: CITIES.map((city) => city.id)
    },
    inStock: Boolean,
    variations: { type: [variationGroupSchema], default: [] }
  },
  { timestamps: true, id: false }
);
var ProductModel = mongoose3.models.Product || model2("Product", productSchema);
var Product_default = ProductModel;

// server/models/Category.ts
import mongoose4, { Schema as Schema3, model as model3 } from "mongoose";
var categorySchema = new Schema3(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, required: true },
    nationwide: { type: Boolean, required: true },
    emoji: { type: String, required: true },
    // Display position on the storefront (set by the admin's reorder buttons).
    sortOrder: { type: Number, default: 0 }
  },
  { timestamps: true, id: false }
);
var CategoryModel = mongoose4.models.Category || model3("Category", categorySchema);
var Category_default = CategoryModel;

// server/models/Banner.ts
import mongoose5, { Schema as Schema4, model as model4 } from "mongoose";
var bannerSchema = new Schema4(
  {
    id: { type: String, required: true, unique: true },
    eyebrow: { type: String, required: true },
    title: { type: String, required: true },
    subtitle: { type: String, required: true },
    price: { type: String, default: "" },
    cta: { type: String, required: true },
    // Category the button scrolls to; empty: the top of the shop section.
    ctaCategoryId: { type: String, default: "" },
    image: { type: String, required: true },
    align: {
      type: String,
      enum: ["left", "right"]
    },
    tone: {
      type: String,
      enum: ["palm", "cream", "coral"],
      required: true
    },
    // Slide position in the homepage slider.
    sortOrder: { type: Number, default: 0 }
  },
  { timestamps: true, id: false }
);
var BannerModel = mongoose5.models.Banner || model4("Banner", bannerSchema);
var Banner_default = BannerModel;

// server/models/Customer.ts
import mongoose6, { Schema as Schema5, model as model5 } from "mongoose";
var customerSchema = new Schema5(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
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
    notes: String,
    // Incremented on password reset so older sign-in tokens stop working.
    tokenVersion: { type: Number, default: 0 }
  },
  { timestamps: true, id: false }
);
customerSchema.index({ phone: 1 });
var CustomerModel = mongoose6.models.Customer || model5("Customer", customerSchema);
var Customer_default = CustomerModel;

// server/models/Order.ts
import mongoose7, { Schema as Schema6, model as model6 } from "mongoose";
var pickupSchema = new Schema6(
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
var variationSchema = new Schema6(
  {
    groupId: String,
    groupName: String,
    optionId: String,
    label: String,
    priceDelta: Number
  },
  { _id: false }
);
var itemSchema = new Schema6(
  {
    key: { type: String, required: true },
    productId: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, required: true },
    basePrice: { type: Number, required: true },
    variations: { type: [variationSchema], default: [] },
    quantity: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);
var orderSchema = new Schema6(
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
    discount: { type: Number, default: 0 },
    voucherCode: String,
    tax: { type: Number, required: true },
    deliveryFee: { type: Number, required: true },
    total: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentMethodId: String,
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
orderSchema.index({ createdAt: -1 });
var OrderModel = mongoose7.models.Order || model6("Order", orderSchema);
var Order_default = OrderModel;

// server/models/Admin.ts
import mongoose8, { Schema as Schema7, model as model7 } from "mongoose";
var adminSchema = new Schema7(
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
  { timestamps: { createdAt: false, updatedAt: true }, id: false }
);
var AdminModel = mongoose8.models.Admin || model7("Admin", adminSchema);
var Admin_default = AdminModel;

// server/models/Settings.ts
import mongoose9, { Schema as Schema8, model as model8 } from "mongoose";
var settingsSchema = new Schema8(
  {
    name: { type: String, required: true },
    logo: { type: String, default: "" },
    phone: { type: String, default: "" },
    whatsapp: { type: String, default: "" },
    email: { type: String, default: "" },
    about: { type: String, default: "" },
    address: { type: String, default: "" },
    addressMapUrl: { type: String, default: "" },
    freeShippingThreshold: { type: Number, default: 3e3, min: 0 },
    paymentMethods: { type: [Schema8.Types.Mixed], default: [] },
    googleAnalyticsId: String,
    googleTagManagerId: String,
    googleSiteVerification: String,
    metaPixelId: String,
    tiktokPixelId: String,
    customHeadScript: String,
    trackingEnabled: { type: Boolean, default: true },
    facebookUrl: { type: String, default: "" },
    instagramUrl: { type: String, default: "" },
    twitterUrl: { type: String, default: "" },
    orderNotifyEmail: { type: String, default: "" },
    blogPosts: { type: [Schema8.Types.Mixed], default: [] },
    // Not set until the admin saves it: the website then shows the built-in lines.
    promiseStrip: { type: [String], default: void 0 },
    // "+" quick-add button on product cards (off: customers open the product to add it).
    quickAddEnabled: { type: Boolean, default: true },
    // Daily ordering hours (Pakistan time). Not set: orders are taken all day.
    storeHours: { type: Schema8.Types.Mixed, default: void 0 }
  },
  { timestamps: true }
);
var SettingsModel = mongoose9.models.Settings || model8("Settings", settingsSchema);
var Settings_default = SettingsModel;

// server/models/RateLimit.ts
import mongoose10, { Schema as Schema9, model as model9 } from "mongoose";
var rateLimitSchema = new Schema9(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 0 },
    // MongoDB removes the entry automatically once the window has passed.
    resetAt: { type: Date, required: true, index: { expires: 0 } }
  },
  { versionKey: false }
);
var RateLimitModel = mongoose10.models.RateLimit || model9("RateLimit", rateLimitSchema);
var RateLimit_default = RateLimitModel;

// server/models/PasswordReset.ts
import mongoose11, { Schema as Schema10, model as model10 } from "mongoose";
var passwordResetSchema = new Schema10(
  {
    email: { type: String, required: true },
    role: { type: String, enum: ["admin", "customer"], required: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } }
  },
  { timestamps: true, versionKey: false }
);
passwordResetSchema.index({ email: 1, role: 1 }, { unique: true });
var PasswordResetModel = mongoose11.models.PasswordReset || model10("PasswordReset", passwordResetSchema);
var PasswordReset_default = PasswordResetModel;

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
function loadEnvironmentFile() {
  const file = path.join(__dirname, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}
loadEnvironmentFile();
var app = express();
var PORT = Number(process.env.PORT) || 3e3;
var IS_PRODUCTION = process.env.NODE_ENV === "production" || !!process.env.VERCEL;
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(express.json({ limit: "10mb" }));
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});
var EDGE_CACHED_PATHS = /* @__PURE__ */ new Set(["/products", "/categories", "/banners", "/settings"]);
app.use("/api", (req, res, next) => {
  if (req.method === "GET" && EDGE_CACHED_PATHS.has(req.path) && !req.get("authorization")) {
    res.setHeader("Vercel-CDN-Cache-Control", "max-age=10, stale-while-revalidate=86400");
  }
  next();
});
app.use("/uploads", express.static(path.join(__dirname, "public", "uploads"), { maxAge: "1y", immutable: true }));
var HttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
  status;
};
function bodyOf(req) {
  return req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
}
function text(value, maxLength = 500) {
  return typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, maxLength) : "";
}
function digitsOf(value) {
  return String(value ?? "").replace(/\D/g, "");
}
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function isValidPhone(phone) {
  const digits = digitsOf(phone);
  return digits.length >= 10 && digits.length <= 15;
}
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function phoneSuffixRegex(digits) {
  return new RegExp(digits.slice(-10).split("").map(escapeRegex).join("\\D*") + "\\D*$");
}
function pick(source, fields) {
  const result = {};
  for (const field of fields) {
    if (field in source) result[field] = source[field];
  }
  return result;
}
function toMongoUpdate(fields) {
  const $set = {};
  const $unset = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === void 0) $unset[key] = "";
    else $set[key] = value;
  }
  return { ...Object.keys($set).length ? { $set } : {}, ...Object.keys($unset).length ? { $unset } : {} };
}
function clientIp(req) {
  return req.ip || req.socket.remoteAddress || "unknown";
}
function karachiDateTime() {
  return (/* @__PURE__ */ new Date()).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi"
  });
}
function karachiDate() {
  return (/* @__PURE__ */ new Date()).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Karachi"
  });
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
async function isRateLimited(key, limit) {
  const entry = await RateLimit_default.findOne({ key, resetAt: { $gt: /* @__PURE__ */ new Date() } }).lean();
  return !!entry && entry.count >= limit;
}
async function recordHit(key, windowMs) {
  const now = /* @__PURE__ */ new Date();
  const active = await RateLimit_default.findOneAndUpdate(
    { key, resetAt: { $gt: now } },
    { $inc: { count: 1 } },
    { returnDocument: "after" }
  ).lean();
  if (active) return active.count;
  try {
    const fresh = await RateLimit_default.findOneAndUpdate(
      { key },
      { $set: { count: 1, resetAt: new Date(now.getTime() + windowMs) } },
      { upsert: true, returnDocument: "after" }
    ).lean();
    return fresh?.count ?? 1;
  } catch {
    return recordHit(key, windowMs);
  }
}
async function clearHits(key) {
  await RateLimit_default.deleteOne({ key });
}
async function enforceRateLimit(key, limit, windowMs, message) {
  const count = await recordHit(key, windowMs);
  if (count > limit) throw new HttpError(429, message);
}
if (!process.env.ADMIN_TOKEN_SECRET) {
  console.warn(
    "ADMIN_TOKEN_SECRET is not set. A temporary key is used, so sign-ins reset on every restart. Set a long random ADMIN_TOKEN_SECRET in the environment."
  );
}
var tokenSecret = process.env.ADMIN_TOKEN_SECRET || randomBytes(48).toString("base64url");
var adminKey = createHmac("sha256", tokenSecret).update("admin-session").digest();
var customerKey = createHmac("sha256", tokenSecret).update("customer-session").digest();
var legacyAdminKey = Buffer.from(tokenSecret);
function signToken(payload, key) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", key).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}
function verifyToken(token, keys) {
  const [encoded, suppliedSignature, extra] = token.split(".");
  if (!encoded || !suppliedSignature || extra) return null;
  const actual = Buffer.from(suppliedSignature, "base64url");
  const valid = keys.some((key) => {
    const expected = createHmac("sha256", key).update(encoded).digest();
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!valid) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload.sub || !payload.email || !Number.isFinite(payload.exp) || !Number.isFinite(payload.ver) || payload.exp <= Date.now() / 1e3) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
function bearerToken(req) {
  const authorization = req.get("authorization") || "";
  return authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
}
function issueAdminToken(admin) {
  const now = Math.floor(Date.now() / 1e3);
  return signToken({ sub: admin.id, email: admin.email, exp: now + 12 * 60 * 60, ver: admin.tokenVersion || 0 }, adminKey);
}
function issueCustomerToken(customer) {
  const now = Math.floor(Date.now() / 1e3);
  return signToken({ sub: customer.id, email: customer.email, exp: now + 30 * 24 * 60 * 60, ver: customer.tokenVersion || 0 }, customerKey);
}
async function findAdminForRequest(req) {
  const session = verifyToken(bearerToken(req), [adminKey, legacyAdminKey]);
  if (!session) return null;
  const admin = await Admin_default.findOne({ id: session.sub, email: session.email }).select("id name email tokenVersion").lean();
  if (!admin || (admin.tokenVersion || 0) !== session.ver) return null;
  return admin;
}
async function requireAdmin(req, res, next) {
  const admin = await findAdminForRequest(req);
  if (!admin) {
    return res.status(401).json({ error: "Admin sign-in required. Please sign in again." });
  }
  res.locals.admin = admin;
  return next();
}
var CUSTOMER_PUBLIC_FIELDS = "-_id -__v -passwordHash -tokenVersion";
function publicCustomer(customer) {
  const { _id, __v, passwordHash, tokenVersion, ...rest } = customer;
  void _id;
  void __v;
  void passwordHash;
  void tokenVersion;
  return rest;
}
async function findCustomerForRequest(req) {
  const session = verifyToken(bearerToken(req), [customerKey]);
  if (!session) return null;
  const customer = await Customer_default.findOne({ id: session.sub }).lean();
  if (!customer || customer.status === "blocked" || customer.email !== session.email || (customer.tokenVersion || 0) !== session.ver) {
    return null;
  }
  return customer;
}
async function ensureAdminSetup() {
  const existingAdmin = await Admin_default.findOne().select("_id").lean();
  if (existingAdmin) return;
  const email = (process.env.ADMIN_EMAIL || "admin@naturacoco.pk").trim().toLowerCase();
  const generatedPassword = !process.env.ADMIN_INITIAL_PASSWORD;
  if (generatedPassword && IS_PRODUCTION) {
    throw new Error("Set ADMIN_INITIAL_PASSWORD before starting production for the first time.");
  }
  if (!generatedPassword && process.env.ADMIN_INITIAL_PASSWORD.length < 14) {
    throw new Error("ADMIN_INITIAL_PASSWORD must be at least 14 characters.");
  }
  const password = process.env.ADMIN_INITIAL_PASSWORD || randomBytes(24).toString("base64url");
  await Admin_default.create({
    id: "admin-" + randomBytes(8).toString("hex"),
    name: "Store Admin",
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    tokenVersion: 0
  });
  if (generatedPassword) {
    console.log(`Initial admin account: ${email}`);
    console.log(`One-time initial admin password: ${password}`);
    console.log("Save this password securely. It will not be shown again.");
  }
}
var databaseReady = null;
function initDatabase() {
  if (!databaseReady) {
    databaseReady = (async () => {
      await db_default();
      await ensureAdminSetup();
    })().catch((error) => {
      databaseReady = null;
      throw error;
    });
  }
  return databaseReady;
}
app.use("/api", async (_req, res, next) => {
  try {
    await initDatabase();
    next();
  } catch (error) {
    console.error("API database initialization failed:", error);
    res.removeHeader("Vercel-CDN-Cache-Control");
    res.status(503).json({ error: "Database connection unavailable. Please try again shortly." });
  }
});
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, database: "connected", timestamp: Date.now() });
});
app.get("/api/images/:file", async (req, res) => {
  const match = /^([a-f0-9]{64})\.[a-z0-9]+$/.exec(String(req.params.file));
  if (!match) return res.status(404).json({ error: "Image not found." });
  const image = await Image_default.findById(match[1]);
  if (!image) return res.status(404).json({ error: "Image not found." });
  res.removeHeader("Pragma");
  res.removeHeader("Expires");
  res.setHeader("Content-Type", image.mime);
  res.setHeader("Cache-Control", "public, max-age=31536000, s-maxage=31536000, immutable");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  return res.send(image.data);
});
app.post("/api/uploads", requireAdmin, async (req, res) => {
  const dataUrl = text(bodyOf(req).dataUrl, 2e7);
  if (!dataUrl.startsWith("data:")) {
    return res.status(400).json({ error: "Please upload an image file." });
  }
  const url = await saveImageDataUrl(dataUrl);
  return res.status(201).json({ url });
});
app.post("/api/auth/admin-login", async (req, res) => {
  const limitKey = `admin-login:${clientIp(req)}`;
  if (await isRateLimited(limitKey, 10)) {
    return res.status(429).json({ error: "Too many sign-in attempts. Try again in 15 minutes." });
  }
  const body = bodyOf(req);
  const login = text(body.email, 200).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const adminCount = await Admin_default.countDocuments();
  const admin = login === "admin" && adminCount === 1 ? await Admin_default.findOne().select("+passwordHash").lean() : await Admin_default.findOne({ email: login }).select("+passwordHash").lean();
  if (!admin || !password || !await bcrypt.compare(password, admin.passwordHash)) {
    await recordHit(limitKey, 15 * 60 * 1e3);
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  await clearHits(limitKey);
  return res.json({
    success: true,
    token: issueAdminToken(admin),
    admin: { id: admin.id, name: admin.name, email: admin.email }
  });
});
app.get("/api/auth/admin-session", requireAdmin, (_req, res) => {
  const admin = res.locals.admin;
  res.json({ valid: true, admin: { id: admin.id, name: admin.name, email: admin.email } });
});
app.get("/api/admins", requireAdmin, async (_req, res) => {
  const admins = await Admin_default.find().select("id name email createdAt").lean();
  res.json(admins.map(({ id, name, email, createdAt }) => ({ id, name, email, createdAt })));
});
app.post("/api/admins", requireAdmin, async (req, res) => {
  const body = bodyOf(req);
  const email = text(body.email, 200).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const name = text(body.name, 100) || "Store Admin";
  if (!isValidEmail(email) || password.length < 14) {
    return res.status(400).json({ error: "Provide a valid email and a password of at least 14 characters." });
  }
  if (await Admin_default.exists({ email })) {
    return res.status(409).json({ error: "An admin account already exists for this email." });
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
  return res.status(201).json({ id: admin.id, name: admin.name, email: admin.email, createdAt: admin.createdAt });
});
var SETTINGS_TEXT_FIELDS = [
  "name",
  "phone",
  "whatsapp",
  "email",
  "about",
  "address",
  "googleAnalyticsId",
  "googleTagManagerId",
  "googleSiteVerification",
  "metaPixelId",
  "tiktokPixelId"
];
function withSettingDefaults(settings) {
  const merged = { ...DEFAULT_SETTINGS, ...settings || {} };
  merged.paymentMethods = resolvePaymentMethods(merged);
  return merged;
}
function sanitizePaymentMethods(value) {
  if (!Array.isArray(value)) throw new HttpError(400, "Payment methods must be a list.");
  return value.slice(0, 20).map((raw, index) => {
    const method = raw && typeof raw === "object" ? raw : {};
    const fee = method.deliveryFee;
    return {
      id: text(method.id, 60) || `method-${index + 1}`,
      title: text(method.title, 120) || `Payment method ${index + 1}`,
      label: text(method.label, 120),
      details: Array.isArray(method.details) ? method.details.map((d) => text(d, 300)).filter(Boolean).slice(0, 20) : [],
      extraTitle: text(method.extraTitle, 120) || void 0,
      extraDetails: Array.isArray(method.extraDetails) ? method.extraDetails.map((d) => text(d, 300)).filter(Boolean).slice(0, 20) : void 0,
      deliveryFee: fee === null ? null : Math.max(0, Number(fee) || 0),
      paymentStatus: text(method.paymentStatus, 120) || "Pending",
      orderMethod: text(method.orderMethod, 200) || void 0,
      orderMethodKarachi: text(method.orderMethodKarachi, 200) || void 0,
      orderMethodNationwide: text(method.orderMethodNationwide, 200) || void 0,
      etaKarachi: text(method.etaKarachi, 120) || void 0,
      etaNationwide: text(method.etaNationwide, 120) || void 0,
      enabled: method.enabled !== false
    };
  });
}
app.get("/api/settings", async (req, res) => {
  let settings = await Settings_default.findOne().select("-_id -__v -createdAt -updatedAt").lean();
  if (!settings) {
    const created = await Settings_default.create(DEFAULT_SETTINGS);
    settings = created.toObject();
  }
  const result = withSettingDefaults(settings);
  const isAdmin = req.get("authorization") ? !!await findAdminForRequest(req) : false;
  if (!isAdmin) delete result.orderNotifyEmail;
  res.json(result);
});
async function sanitizeBlogPosts(value) {
  if (!Array.isArray(value)) throw new HttpError(400, "Blog posts must be a list.");
  const posts = [];
  for (const [index, raw] of value.slice(0, 30).entries()) {
    const post = raw && typeof raw === "object" ? raw : {};
    const title = text(post.title, 160);
    if (!title) throw new HttpError(400, `Blog post #${index + 1}: please add a title.`);
    const image = await saveImageDataUrl(text(post.image, 2e7));
    if (!image) throw new HttpError(400, `Blog post "${title}": please add a picture.`);
    posts.push({
      id: text(post.id, 60) || `post-${Date.now()}-${index}`,
      title,
      excerpt: text(post.excerpt, 400),
      image,
      category: text(post.category, 60) || "Wellness",
      readTime: text(post.readTime, 30) || "3 min read",
      content: Array.isArray(post.content) ? post.content.map((paragraph) => text(paragraph, 4e3)).filter(Boolean).slice(0, 40) : []
    });
  }
  return posts;
}
app.put("/api/settings", requireAdmin, async (req, res) => {
  const body = bodyOf(req);
  const updates = {};
  for (const field of SETTINGS_TEXT_FIELDS) {
    if (field in body) updates[field] = text(body[field], field === "about" ? 2e3 : 300);
  }
  if ("name" in updates && !updates.name) updates.name = DEFAULT_SETTINGS.name;
  if ("logo" in body) updates.logo = await saveImageDataUrl(text(body.logo, 2e7)) || "/logo.png";
  if ("customHeadScript" in body) updates.customHeadScript = text(body.customHeadScript, 2e4);
  if ("trackingEnabled" in body) updates.trackingEnabled = body.trackingEnabled !== false;
  if ("quickAddEnabled" in body) updates.quickAddEnabled = body.quickAddEnabled !== false;
  if ("storeHours" in body) {
    const raw = body.storeHours && typeof body.storeHours === "object" ? body.storeHours : {};
    if (!isValidTime(raw.open) || !isValidTime(raw.close)) {
      return res.status(400).json({ error: "Please choose a valid opening and closing time." });
    }
    updates.storeHours = {
      enabled: raw.enabled === true,
      open: raw.open,
      close: raw.close,
      closedNow: raw.closedNow === true,
      closedMessage: text(raw.closedMessage, 200)
    };
  }
  if ("freeShippingThreshold" in body) {
    const threshold = Number(body.freeShippingThreshold);
    if (!Number.isFinite(threshold) || threshold < 0) {
      return res.status(400).json({ error: "Free shipping threshold must be a positive number." });
    }
    updates.freeShippingThreshold = threshold;
  }
  if ("paymentMethods" in body) updates.paymentMethods = sanitizePaymentMethods(body.paymentMethods);
  for (const field of ["facebookUrl", "instagramUrl", "twitterUrl"]) {
    if (!(field in body)) continue;
    const url = text(body[field], 300);
    if (url && !/^https?:\/\/\S+$/i.test(url)) {
      return res.status(400).json({ error: "Social media links must be full links starting with https://" });
    }
    updates[field] = url;
  }
  if ("addressMapUrl" in body) {
    const url = text(body.addressMapUrl, 500);
    if (url && !/^https:\/\/\S+$/i.test(url)) {
      return res.status(400).json({ error: "The Google Maps link must be a full link starting with https://" });
    }
    updates.addressMapUrl = url;
  }
  if ("promiseStrip" in body) {
    if (!Array.isArray(body.promiseStrip)) {
      return res.status(400).json({ error: "The banner strip must be a list of lines." });
    }
    const lines = body.promiseStrip.slice(0, PROMISE_STRIP_SIZE).map((line) => text(line, PROMISE_STRIP_MAX_LENGTH));
    while (lines.length < PROMISE_STRIP_SIZE) lines.push("");
    updates.promiseStrip = lines;
  }
  if ("orderNotifyEmail" in body) {
    const email = text(body.orderNotifyEmail, 200).toLowerCase();
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address for new-order notifications." });
    }
    updates.orderNotifyEmail = email;
  }
  if ("blogPosts" in body) updates.blogPosts = await sanitizeBlogPosts(body.blogPosts);
  const settings = await Settings_default.findOneAndUpdate(
    {},
    { $set: updates },
    { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
  ).select("-_id -__v -createdAt -updatedAt").lean();
  return res.json(withSettingDefaults(settings));
});
var CATEGORY_FIELDS = ["name", "tagline", "nationwide", "emoji"];
function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
async function sanitizeCategory(body) {
  const fields = pick(body, CATEGORY_FIELDS);
  const result = {};
  if ("name" in fields) result.name = text(fields.name, 80);
  if ("tagline" in fields) result.tagline = text(fields.tagline, 200) || "Fresh and 100% natural";
  if ("nationwide" in fields) result.nationwide = fields.nationwide !== false;
  if ("emoji" in fields) result.emoji = await saveImageDataUrl(text(fields.emoji, 2e7)) || "coconut";
  return result;
}
function listCategories() {
  return Category_default.find().sort({ sortOrder: 1, createdAt: 1 }).select("-_id -__v").lean();
}
app.get("/api/categories", async (_req, res) => {
  res.json(await listCategories());
});
app.post("/api/categories", requireAdmin, async (req, res) => {
  const body = bodyOf(req);
  const category = await sanitizeCategory({ tagline: "", nationwide: true, emoji: "coconut", ...body });
  if (!category.name) return res.status(400).json({ error: "Please provide a category name." });
  let id = slugify(text(body.id, 80)) || slugify(String(category.name)) || `cat-${Date.now()}`;
  if (await Category_default.exists({ id })) id = `${id}-${Date.now().toString().slice(-4)}`;
  const last = await Category_default.findOne().sort({ sortOrder: -1 }).select("sortOrder").lean();
  const saved = await Category_default.create({ ...category, id, sortOrder: (last?.sortOrder ?? -1) + 1 });
  const { _id, __v, ...response } = saved.toObject();
  void _id;
  void __v;
  res.status(201).json(response);
});
app.put("/api/categories", requireAdmin, async (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ error: "Expected a list of categories." });
  const operations = [];
  for (const [index, raw] of req.body.entries()) {
    const id = text(raw?.id, 80);
    if (!id) continue;
    const category = await sanitizeCategory(raw);
    operations.push({
      updateOne: {
        filter: { id },
        update: { $set: { ...category, id, sortOrder: index } },
        upsert: true
      }
    });
  }
  if (operations.length) await Category_default.bulkWrite(operations);
  res.json(await listCategories());
});
app.put("/api/categories/:id", requireAdmin, async (req, res) => {
  const updates = await sanitizeCategory(bodyOf(req));
  if ("name" in updates && !updates.name) return res.status(400).json({ error: "Please provide a category name." });
  const updated = await Category_default.findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  ).select("-_id -__v").lean();
  if (!updated) return res.status(404).json({ error: "Category not found." });
  return res.json(updated);
});
app.delete("/api/categories/:id", requireAdmin, async (req, res) => {
  const id = req.params.id;
  const deleted = await Category_default.findOneAndDelete({ id });
  if (!deleted) return res.status(404).json({ error: "Category not found." });
  const result = await Product_default.updateMany({ categoryId: id }, { $set: { categoryId: "no-category" } });
  return res.json({ success: true, id, reassignedCount: result.modifiedCount });
});
var PRODUCT_FIELDS = [
  "categoryId",
  "name",
  "image",
  "price",
  "originalPrice",
  "unit",
  "badge",
  "description",
  "size",
  "howToUse",
  "benefits",
  "faqs",
  "cityVisibility",
  "allowedCityIds",
  "inStock",
  "variations"
];
var CITY_IDS = new Set(CITIES.map((city) => city.id));
function sanitizeVariations(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 10).flatMap((raw, gi) => {
    const group = raw && typeof raw === "object" ? raw : {};
    const name = text(group.name, 60);
    const options = (Array.isArray(group.options) ? group.options : []).slice(0, 30).flatMap((rawOption, oi) => {
      const option = rawOption && typeof rawOption === "object" ? rawOption : {};
      const label = text(option.label, 80);
      if (!label) return [];
      const priceDelta = Math.max(0, Math.round(Number(option.priceDelta) || 0));
      return [{ id: text(option.id, 60) || `o${gi}-${oi}`, label, priceDelta }];
    });
    if (!name || options.length === 0) return [];
    return [{
      id: text(group.id, 60) || `g${gi}`,
      name,
      type: group.type === "multi" ? "multi" : "single",
      required: group.required === true,
      options
    }];
  });
}
async function sanitizeProduct(body) {
  const fields = pick(body, PRODUCT_FIELDS);
  const result = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === void 0) {
      result[key] = null;
      continue;
    }
    switch (key) {
      case "price":
      case "originalPrice": {
        const amount = Number(value);
        if (!Number.isFinite(amount) || amount < 0) throw new HttpError(400, "Prices must be positive numbers.");
        result[key] = amount;
        break;
      }
      case "image":
        result.image = await saveImageDataUrl(text(value, 2e7));
        break;
      case "description":
      case "howToUse":
        result[key] = text(value, 5e3);
        break;
      case "benefits":
        result.benefits = Array.isArray(value) ? value.map((b) => text(b, 300)).filter(Boolean).slice(0, 30) : [];
        break;
      case "faqs":
        result.faqs = Array.isArray(value) ? value.map((f) => ({ question: text(f?.question, 300), answer: text(f?.answer, 2e3) })).filter((f) => f.question && f.answer).slice(0, 30) : [];
        break;
      case "allowedCityIds":
        result.allowedCityIds = Array.isArray(value) ? value.map(String).filter((id) => CITY_IDS.has(id)) : [];
        break;
      case "cityVisibility":
        if (!["nationwide", "karachi_only", "custom"].includes(String(value))) {
          throw new HttpError(400, "Invalid city visibility option.");
        }
        result.cityVisibility = value;
        break;
      case "inStock":
        result.inStock = value !== false;
        break;
      case "variations":
        result.variations = sanitizeVariations(value);
        break;
      default:
        result[key] = text(value, 300);
    }
  }
  return result;
}
app.get("/api/products", async (_req, res) => {
  res.json(await Product_default.find().sort({ createdAt: -1, _id: 1 }).select("-_id -__v").lean());
});
app.post("/api/products", requireAdmin, async (req, res) => {
  const body = bodyOf(req);
  const product = await sanitizeProduct(body);
  for (const key of Object.keys(product)) if (product[key] === null) delete product[key];
  if (!product.name) return res.status(400).json({ error: "Please enter a product name." });
  if (product.price === void 0) return res.status(400).json({ error: "Please enter a product price." });
  if (!product.image) return res.status(400).json({ error: "Please add a product image." });
  let id = text(body.id, 80) || `p-${Date.now()}`;
  if (await Product_default.exists({ id })) id = `p-${Date.now()}-${randomBytes(2).toString("hex")}`;
  const saved = await Product_default.create({
    benefits: [],
    faqs: [],
    cityVisibility: "karachi_only",
    inStock: true,
    description: "",
    categoryId: "no-category",
    ...product,
    id
  });
  const { _id, __v, ...response } = saved.toObject();
  void _id;
  void __v;
  res.status(201).json(response);
});
app.put("/api/products/:id", requireAdmin, async (req, res) => {
  const updates = await sanitizeProduct(bodyOf(req));
  if ("name" in updates && !updates.name) return res.status(400).json({ error: "Please enter a product name." });
  if ("price" in updates && updates.price === null) return res.status(400).json({ error: "Please enter a product price." });
  if ("image" in updates && !updates.image) return res.status(400).json({ error: "Please add a product image." });
  const updated = await Product_default.findOneAndUpdate({ id: req.params.id }, toMongoUpdate(updates), {
    returnDocument: "after",
    runValidators: true
  }).select("-_id -__v").lean();
  if (!updated) return res.status(404).json({ error: "Product not found." });
  return res.json(updated);
});
app.delete("/api/products/:id", requireAdmin, async (req, res) => {
  const deleted = await Product_default.findOneAndDelete({ id: req.params.id });
  if (!deleted) return res.status(404).json({ error: "Product not found." });
  return res.json({ success: true, id: req.params.id });
});
var BANNER_FIELDS = ["eyebrow", "title", "subtitle", "price", "cta", "ctaCategoryId", "image", "align", "tone"];
async function sanitizeBanner(body) {
  const fields = pick(body, BANNER_FIELDS);
  const result = {};
  for (const [key, value] of Object.entries(fields)) {
    if (key === "image") result.image = await saveImageDataUrl(text(value, 2e7));
    else if (key === "align") result.align = value === "left" ? "left" : "right";
    else if (key === "tone") result.tone = ["palm", "cream", "coral"].includes(String(value)) ? value : "palm";
    else if (key === "ctaCategoryId") {
      const categoryId = text(value, 80);
      result.ctaCategoryId = categoryId && await Category_default.exists({ id: categoryId }) ? categoryId : "";
    } else result[key] = text(value, 300);
  }
  return result;
}
function listBanners() {
  return Banner_default.find().sort({ sortOrder: 1, createdAt: 1 }).select("-_id -__v").lean();
}
app.get("/api/banners", async (_req, res) => {
  res.json(await listBanners());
});
app.put("/api/banners", requireAdmin, async (req, res) => {
  if (!Array.isArray(req.body) || req.body.length === 0) {
    return res.status(400).json({ error: "At least one hero banner is required." });
  }
  const slides = [];
  for (const [index, raw] of req.body.entries()) {
    const id = text(raw?.id, 80) || `h-${Date.now()}-${index}`;
    const slide = await sanitizeBanner(raw);
    for (const field of ["eyebrow", "title", "subtitle", "cta", "image"]) {
      if (!slide[field]) {
        return res.status(400).json({ error: `Banner #${index + 1}: please fill in the ${field} field.` });
      }
    }
    slides.push({ ...slide, id, sortOrder: index });
  }
  await Banner_default.bulkWrite(
    slides.map((slide) => ({ updateOne: { filter: { id: slide.id }, update: { $set: slide }, upsert: true } }))
  );
  await Banner_default.deleteMany({ id: { $nin: slides.map((slide) => slide.id) } });
  return res.json(await listBanners());
});
app.put("/api/banners/:id", requireAdmin, async (req, res) => {
  const updated = await Banner_default.findOneAndUpdate(
    { id: req.params.id },
    { $set: await sanitizeBanner(bodyOf(req)) },
    { returnDocument: "after", runValidators: true }
  ).select("-_id -__v").lean();
  if (!updated) return res.status(404).json({ error: "Banner not found." });
  return res.json(updated);
});
var ORDER_STAGES = ["placed", "prep", "transit", "delivered"];
app.get("/api/orders", requireAdmin, async (_req, res) => {
  res.json(await Order_default.find().select("-_id -__v").sort({ createdAt: -1 }).lean());
});
app.get("/api/orders/track/:ref", async (req, res) => {
  const phone = digitsOf(req.query.phone);
  const order = await Order_default.findOne({ ref: req.params.ref }).select("ref stage paymentStatus deliveryFee total eta phone").lean();
  const orderPhone = digitsOf(order?.phone);
  if (!order || phone.length < 7 || orderPhone.slice(-7) !== phone.slice(-7)) {
    return res.status(404).json({ error: "Order not found." });
  }
  return res.json({
    ref: order.ref,
    stage: order.stage || "placed",
    paymentStatus: order.paymentStatus,
    deliveryFee: order.deliveryFee,
    total: order.total,
    eta: order.eta
  });
});
app.get("/api/orders/:ref", requireAdmin, async (req, res) => {
  const order = await Order_default.findOne({ ref: req.params.ref }).select("-_id -__v").lean();
  if (!order) return res.status(404).json({ error: "Order not found." });
  return res.json(order);
});
async function createOrderWithUniqueRef(order) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const digits = attempt < 4 ? 6 : 8;
    const ref = `NC-${randomInt(10 ** (digits - 1), 10 ** digits)}`;
    try {
      return await Order_default.create({ ...order, ref });
    } catch (error) {
      if (error?.code !== 11e3) throw error;
    }
  }
  throw new Error("Could not generate a unique order reference.");
}
app.post("/api/orders", async (req, res) => {
  await enforceRateLimit(
    `orders:${clientIp(req)}`,
    30,
    60 * 60 * 1e3,
    "Too many orders from this connection. Please contact the store on WhatsApp."
  );
  const body = bodyOf(req);
  const mode = body.mode === "pickup" ? "pickup" : "delivery";
  const pickup = mode === "pickup" ? PICKUP_LOCATIONS.find((p) => p.id === body.pickupId) ?? PICKUP_LOCATIONS[0] : null;
  const coverage = "karachi";
  const cityId = mode === "pickup" ? null : "karachi";
  const location = { mode, coverage, cityId };
  const customerName = text(body.customerName, 100);
  const phone = text(body.phone, 30);
  const deliveryArea = text(body.deliveryArea, 120);
  const notes = text(body.notes, 1e3);
  const address = mode === "pickup" ? pickup?.address ?? "" : text(body.address, 600);
  if (!customerName) throw new OrderValidationError("Please enter your name.");
  if (!isValidPhone(phone)) throw new OrderValidationError("Please enter a valid phone number (e.g. 03XX XXX XXXX).");
  if (mode === "delivery" && address.length < 5) throw new OrderValidationError("Please enter your complete delivery address.");
  if (mode === "delivery" && !deliveryArea) throw new OrderValidationError("Please select your Karachi delivery area.");
  const requestedItems = Array.isArray(body.items) ? body.items : [];
  const productIds = requestedItems.map((item) => String(item?.productId));
  const products = await Product_default.find({ id: { $in: productIds } }).lean();
  const items = buildOrderItems(requestedItems, products);
  for (const item of items) {
    const product = products.find((p) => p.id === item.productId);
    if (!isProductVisibleInLocation(product, location)) {
      throw new OrderValidationError(`"${product.name}" is not available for your delivery location.`);
    }
  }
  const settings = withSettingDefaults(await Settings_default.findOne().lean());
  if (!isStoreOpen(settings.storeHours)) throw new HttpError(403, storeClosedMessage(settings.storeHours));
  const method = enabledPaymentMethods(settings).find((m) => m.id === body.paymentMethodId);
  if (!method) throw new OrderValidationError("Please choose an available payment method.");
  const isPickup = mode === "pickup";
  const pricing = computePricing({
    subtotal: cartTotal(items),
    method,
    isPickup,
    freeShippingThreshold: settings.freeShippingThreshold,
    voucherCode: typeof body.voucherCode === "string" ? body.voucherCode : null
  });
  const customer = await findCustomerForRequest(req);
  const saved = await createOrderWithUniqueRef({
    mode,
    cityId,
    deliveryArea: deliveryArea || void 0,
    pickup,
    address,
    phone,
    customerName,
    customerEmail: customer?.email || "",
    customerId: customer?.id,
    items,
    itemsTotal: pricing.subtotal,
    discount: pricing.discount,
    voucherCode: pricing.voucherCode || void 0,
    tax: pricing.tax,
    deliveryFee: pricing.deliveryFee,
    total: pricing.total,
    paymentMethod: method.orderMethodKarachi || method.orderMethod || method.title || "Payment method",
    paymentMethodId: method.id,
    paymentStatus: method.paymentStatus || "Pending",
    notes: notes || void 0,
    placedAt: karachiDateTime(),
    eta: isPickup ? pickup?.readyIn || "20\u201330 min" : method.etaKarachi || "To be confirmed",
    stage: "placed"
  });
  if (customer) {
    await Customer_default.updateOne(
      { id: customer.id },
      {
        $inc: { totalOrders: 1, totalSpent: pricing.total },
        ...!customer.address && mode === "delivery" ? { $set: { address } } : {}
      }
    );
  }
  const { _id, __v, ...response } = saved.toObject();
  void _id;
  void __v;
  await notifyNewOrder(response, settings, method);
  return res.status(201).json(response);
});
var ORDER_EDIT_FIELDS = ["stage", "phone", "address", "paymentMethod", "paymentStatus", "notes", "customerName"];
app.put("/api/orders/:ref", requireAdmin, async (req, res) => {
  const fields = pick(bodyOf(req), ORDER_EDIT_FIELDS);
  const updates = {};
  for (const [key, value] of Object.entries(fields)) updates[key] = text(value, key === "notes" ? 1e3 : 600);
  if ("stage" in updates && !ORDER_STAGES.includes(updates.stage)) {
    return res.status(400).json({ error: "Invalid order stage." });
  }
  if ("phone" in updates && !updates.phone) return res.status(400).json({ error: "Phone number is required." });
  if ("address" in updates && !updates.address) return res.status(400).json({ error: "Address is required." });
  const updated = await Order_default.findOneAndUpdate(
    { ref: req.params.ref },
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  ).select("-_id -__v").lean();
  if (!updated) return res.status(404).json({ error: "Order not found." });
  return res.json(updated);
});
app.put("/api/orders/:ref/status", requireAdmin, async (req, res) => {
  const stage = bodyOf(req).stage;
  if (!ORDER_STAGES.includes(stage)) {
    return res.status(400).json({ error: "Invalid order stage." });
  }
  const updated = await Order_default.findOneAndUpdate(
    { ref: req.params.ref },
    { $set: { stage } },
    { returnDocument: "after", runValidators: true }
  ).select("-_id -__v").lean();
  if (!updated) return res.status(404).json({ error: "Order not found." });
  return res.json(updated);
});
app.delete("/api/orders/:ref", requireAdmin, async (req, res) => {
  const deleted = await Order_default.findOneAndDelete({ ref: req.params.ref });
  if (!deleted) return res.status(404).json({ error: "Order not found." });
  return res.json({ success: true, ref: req.params.ref });
});
var MIN_CUSTOMER_PASSWORD = 6;
var MIN_ADMIN_PASSWORD = 14;
app.get("/api/customers", requireAdmin, async (_req, res) => {
  res.json(await Customer_default.find().select(CUSTOMER_PUBLIC_FIELDS).sort({ createdAt: -1 }).lean());
});
app.post("/api/customers", async (req, res) => {
  const isAdmin = !!await findAdminForRequest(req);
  if (!isAdmin) {
    await enforceRateLimit(
      `signup:${clientIp(req)}`,
      10,
      60 * 60 * 1e3,
      "Too many accounts created from this connection. Please try again later."
    );
  }
  const body = bodyOf(req);
  const name = text(body.name, 100);
  const email = text(body.email, 200).toLowerCase();
  const phone = text(body.phone, 30);
  const password = typeof body.password === "string" ? body.password.trim() : "";
  if (!name) return res.status(400).json({ error: "Please enter your full name." });
  if (!isValidEmail(email)) return res.status(400).json({ error: "Please provide a valid email address." });
  if (!isValidPhone(phone)) return res.status(400).json({ error: "Please provide a valid mobile number (e.g. 03XX XXX XXXX)." });
  if (password.length < MIN_CUSTOMER_PASSWORD) {
    return res.status(400).json({ error: `Password must be at least ${MIN_CUSTOMER_PASSWORD} characters.` });
  }
  if (await Customer_default.exists({ email })) {
    return res.status(409).json({ error: "This email is already registered. Please sign in instead." });
  }
  const saved = await Customer_default.create({
    id: `cust-${Date.now()}-${randomBytes(2).toString("hex")}`,
    name,
    email,
    phone,
    passwordHash: await bcrypt.hash(password, 12),
    city: text(body.city, 60) || void 0,
    address: text(body.address, 600) || void 0,
    registeredAt: karachiDate(),
    totalOrders: 0,
    totalSpent: 0,
    status: isAdmin && body.status === "blocked" ? "blocked" : "active",
    notes: isAdmin ? text(body.notes, 1e3) || void 0 : void 0,
    tokenVersion: 0
  });
  const customer = publicCustomer(saved.toObject());
  if (isAdmin) return res.status(201).json(customer);
  return res.status(201).json({ success: true, customer, token: issueCustomerToken(saved) });
});
app.put("/api/customers/:id", requireAdmin, async (req, res) => {
  const id = req.params.id;
  const body = bodyOf(req);
  const existing = await Customer_default.findOne({ id }).lean();
  if (!existing) return res.status(404).json({ error: "Customer not found." });
  const $set = {};
  const $inc = {};
  if ("name" in body) {
    $set.name = text(body.name, 100);
    if (!$set.name) return res.status(400).json({ error: "Customer name is required." });
  }
  if ("email" in body) {
    const email = text(body.email, 200).toLowerCase();
    if (!isValidEmail(email)) return res.status(400).json({ error: "Please provide a valid email address." });
    if (await Customer_default.exists({ email, id: { $ne: id } })) {
      return res.status(409).json({ error: "This email is already registered." });
    }
    $set.email = email;
  }
  if ("phone" in body) {
    const phone = text(body.phone, 30);
    if (!isValidPhone(phone)) return res.status(400).json({ error: "Please provide a valid mobile number." });
    $set.phone = phone;
  }
  for (const field of ["city", "address", "notes"]) {
    if (field in body) $set[field] = text(body[field], field === "notes" ? 1e3 : 600);
  }
  if ("status" in body) {
    $set.status = body.status === "blocked" ? "blocked" : "active";
    if ($set.status === "blocked" && existing.status !== "blocked") $inc.tokenVersion = 1;
  }
  const password = typeof body.password === "string" ? body.password.trim() : "";
  if (password) {
    if (password.length < MIN_CUSTOMER_PASSWORD) {
      return res.status(400).json({ error: `Password must be at least ${MIN_CUSTOMER_PASSWORD} characters.` });
    }
    $set.passwordHash = await bcrypt.hash(password, 12);
    $inc.tokenVersion = 1;
  }
  const updated = await Customer_default.findOneAndUpdate(
    { id },
    { ...Object.keys($set).length ? { $set } : {}, ...Object.keys($inc).length ? { $inc } : {} },
    { returnDocument: "after", runValidators: true }
  ).select(CUSTOMER_PUBLIC_FIELDS).lean();
  return res.json(updated);
});
app.delete("/api/customers/:id", requireAdmin, async (req, res) => {
  const deleted = await Customer_default.findOneAndDelete({ id: req.params.id });
  if (!deleted) return res.status(404).json({ error: "Customer not found." });
  return res.json({ success: true, id: req.params.id });
});
app.post("/api/auth/customer-login", async (req, res) => {
  const limitKey = `customer-login:${clientIp(req)}`;
  if (await isRateLimited(limitKey, 20)) {
    return res.status(429).json({ error: "Too many sign-in attempts. Please try again in 15 minutes." });
  }
  const body = bodyOf(req);
  const login = text(body.email, 200);
  const password = typeof body.password === "string" ? body.password.trim() : "";
  if (!login || !password) {
    return res.status(400).json({ error: "Please enter your email/mobile number and your password." });
  }
  const digits = digitsOf(login);
  const customer = await Customer_default.findOne({
    $or: [
      { email: login.toLowerCase() },
      ...!login.includes("@") && digits.length >= 10 ? [{ phone: { $regex: phoneSuffixRegex(digits) } }] : []
    ]
  }).select("+passwordHash").lean();
  if (!customer || !await bcrypt.compare(password, customer.passwordHash)) {
    await recordHit(limitKey, 15 * 60 * 1e3);
    return res.status(401).json({ error: "Email/mobile number or password is incorrect." });
  }
  if (customer.status === "blocked") {
    return res.status(403).json({ error: "This customer account has been suspended by the store admin." });
  }
  await clearHits(limitKey);
  return res.json({ success: true, customer: publicCustomer(customer), token: issueCustomerToken(customer) });
});
app.get("/api/auth/customer-session", async (req, res) => {
  const customer = await findCustomerForRequest(req);
  if (!customer) return res.status(401).json({ valid: false, error: "Please sign in again." });
  return res.json({ valid: true, customer: publicCustomer(customer) });
});
async function requireCustomer(req, res, next) {
  const customer = await findCustomerForRequest(req);
  if (!customer) return res.status(401).json({ error: "Please sign in again." });
  res.locals.customer = customer;
  return next();
}
app.get("/api/auth/customer-orders", requireCustomer, async (_req, res) => {
  const customer = res.locals.customer;
  const orders = await Order_default.find({ $or: [{ customerId: customer.id }, { customerEmail: customer.email }] }).select("ref placedAt stage total deliveryFee paymentMethod paymentMethodId paymentStatus eta items.name items.quantity").sort({ createdAt: -1 }).limit(50).lean();
  return res.json(
    orders.map(({ _id, ...order }) => {
      void _id;
      return {
        ...order,
        stage: order.stage || "placed",
        items: (order.items || []).map(({ name, quantity }) => ({ name, quantity }))
      };
    })
  );
});
app.put("/api/auth/customer-profile", requireCustomer, async (req, res) => {
  const customer = res.locals.customer;
  const body = bodyOf(req);
  const $set = {};
  if ("name" in body) {
    $set.name = text(body.name, 100);
    if (!$set.name) return res.status(400).json({ error: "Please enter your full name." });
  }
  if ("phone" in body) {
    const phone = text(body.phone, 30);
    if (!isValidPhone(phone)) return res.status(400).json({ error: "Please provide a valid mobile number (e.g. 03XX XXX XXXX)." });
    $set.phone = phone;
  }
  if ("city" in body) $set.city = text(body.city, 60);
  if ("address" in body) $set.address = text(body.address, 600);
  const updated = await Customer_default.findOneAndUpdate({ id: customer.id }, { $set }, { returnDocument: "after", runValidators: true }).select(CUSTOMER_PUBLIC_FIELDS).lean();
  return res.json({ success: true, customer: updated });
});
app.put("/api/auth/customer-password", requireCustomer, async (req, res) => {
  const customer = res.locals.customer;
  const limitKey = `customer-password:${customer.id}`;
  if (await isRateLimited(limitKey, 10)) {
    return res.status(429).json({ error: "Too many attempts. Please try again in 15 minutes." });
  }
  const body = bodyOf(req);
  const current = typeof body.currentPassword === "string" ? body.currentPassword.trim() : "";
  const next = typeof body.newPassword === "string" ? body.newPassword.trim() : "";
  const full = await Customer_default.findOne({ id: customer.id }).select("+passwordHash").lean();
  if (!full || !current || !await bcrypt.compare(current, full.passwordHash)) {
    await recordHit(limitKey, 15 * 60 * 1e3);
    return res.status(400).json({ error: "Your current password is not correct." });
  }
  if (next.length < MIN_CUSTOMER_PASSWORD) {
    return res.status(400).json({ error: `New password must be at least ${MIN_CUSTOMER_PASSWORD} characters.` });
  }
  const updated = await Customer_default.findOneAndUpdate(
    { id: customer.id },
    { $set: { passwordHash: await bcrypt.hash(next, 12) }, $inc: { tokenVersion: 1 } },
    { returnDocument: "after" }
  ).lean();
  await clearHits(limitKey);
  return res.json({ success: true, token: issueCustomerToken(updated), message: "Your password has been changed." });
});
app.put("/api/auth/admin-password", requireAdmin, async (req, res) => {
  const admin = res.locals.admin;
  const limitKey = `admin-password:${admin.id}`;
  if (await isRateLimited(limitKey, 10)) {
    return res.status(429).json({ error: "Too many attempts. Please try again in 15 minutes." });
  }
  const body = bodyOf(req);
  const current = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const next = typeof body.newPassword === "string" ? body.newPassword : "";
  const full = await Admin_default.findOne({ id: admin.id }).select("+passwordHash").lean();
  if (!full || !current || !await bcrypt.compare(current, full.passwordHash)) {
    await recordHit(limitKey, 15 * 60 * 1e3);
    return res.status(400).json({ error: "Your current password is not correct." });
  }
  if (next.length < MIN_ADMIN_PASSWORD) {
    return res.status(400).json({ error: `New password must be at least ${MIN_ADMIN_PASSWORD} characters.` });
  }
  if (next === current) return res.status(400).json({ error: "Please choose a password different from the current one." });
  const updated = await Admin_default.findOneAndUpdate(
    { id: admin.id },
    { $set: { passwordHash: await bcrypt.hash(next, 12) }, $inc: { tokenVersion: 1 } },
    { returnDocument: "after" }
  ).lean();
  await clearHits(limitKey);
  return res.json({ success: true, token: issueAdminToken(updated), message: "Admin password changed." });
});
function smtpConfigured() {
  return !!(process.env.SMTP_USER && process.env.SMTP_PASS);
}
function mailTransport() {
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (!smtpUser || !smtpPass) throw new Error("SMTP credentials are not configured.");
  const smtpPort = Number(process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass }
  });
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
var rupees = (amount) => `Rs. ${Math.round(amount || 0).toLocaleString("en-PK")}`;
function orderEmailHtml(order, heading, intro, extra = "") {
  const row = (label, value, bold = false) => `<tr><td style="padding:4px 0;color:#4a5568">${label}</td><td style="padding:4px 0;text-align:right;color:#1a4d2e;${bold ? "font-weight:bold" : ""}">${value}</td></tr>`;
  const items = order.items.map((item) => {
    const options = item.variations?.length ? ` (${item.variations.map((v) => escapeHtml(v.label)).join(", ")})` : "";
    return row(`${item.quantity} \xD7 ${escapeHtml(item.name)}${options}`, rupees(cartItemLineTotal(item)));
  }).join("");
  const fee = order.deliveryFee > 0 ? rupees(order.deliveryFee) : order.paymentMethodId === "bykea" ? "Confirmed after order" : "Free";
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#faf9f6">
      <h2 style="color:#1a4d2e;margin:0 0 6px">${escapeHtml(heading)}</h2>
      <p style="color:#4a5568;font-size:14px;margin:0 0 16px">${intro}</p>
      <p style="font-size:14px;color:#1a4d2e;margin:0 0 12px"><strong>Order ${escapeHtml(order.ref)}</strong> \xB7 ${escapeHtml(order.placedAt)}</p>
      <table style="width:100%;font-size:14px;border-collapse:collapse">
        ${items}
        <tr><td colspan="2" style="border-top:1px solid #e2e8f0"></td></tr>
        ${order.discount ? row("Discount", "- " + rupees(order.discount)) : ""}
        ${order.tax > 0 ? row("GST", rupees(order.tax)) : ""}
        ${row("Delivery", fee)}
        ${row("Total", rupees(order.total), true)}
      </table>
      <p style="font-size:14px;color:#1a4d2e;margin:16px 0 4px"><strong>Customer:</strong> ${escapeHtml(order.customerName)} \xB7 ${escapeHtml(order.phone)}</p>
      <p style="font-size:14px;color:#1a4d2e;margin:0 0 4px"><strong>${order.mode === "pickup" ? "Pickup" : "Address"}:</strong> ${escapeHtml(order.address)}</p>
      <p style="font-size:14px;color:#1a4d2e;margin:0 0 4px"><strong>Payment:</strong> ${escapeHtml(order.paymentMethod)} \u2014 ${escapeHtml(order.paymentStatus)}</p>
      ${order.notes ? `<p style="font-size:14px;color:#1a4d2e;margin:0 0 4px"><strong>Notes:</strong> ${escapeHtml(order.notes)}</p>` : ""}
      ${extra}
    </div>`;
}
async function notifyNewOrder(order, settings, method) {
  if (!smtpConfigured()) return;
  try {
    const transport = mailTransport();
    const from = `"Natura Coco" <${process.env.SMTP_USER}>`;
    const storeInbox = settings.orderNotifyEmail || process.env.SMTP_USER;
    const jobs = [
      transport.sendMail({
        from,
        to: storeInbox,
        subject: `New order ${order.ref} \u2014 ${rupees(order.total)} (${order.customerName})`,
        html: orderEmailHtml(order, "New order received", "A customer just placed this order on the website. Open the admin panel to process it.")
      })
    ];
    if (order.customerEmail) {
      const whatsapp = digitsOf(settings.whatsapp || settings.phone).replace(/^0/, "92");
      const advance = method.id === "bykea" ? `<div style="margin-top:16px;padding:12px;border-radius:12px;background:#fffbeb;border:1px solid #fde68a;font-size:13px;color:#78350f">
               <strong>Advance payment needed.</strong> Please pay the order total online and send the payment screenshot on WhatsApp${whatsapp ? ` (+${whatsapp})` : ""} with your order number.
               ${method.extraDetails?.length ? `<br><br><strong>${escapeHtml(method.extraTitle || "Bank Details:")}</strong><br>${method.extraDetails.map(escapeHtml).join("<br>")}` : ""}
             </div>` : "";
      jobs.push(
        transport.sendMail({
          from,
          to: order.customerEmail,
          subject: `Your Natura Coco order ${order.ref}`,
          html: orderEmailHtml(order, "Thank you for your order!", "We have received your order and will confirm it shortly.", advance)
        })
      );
    }
    const outcome = await Promise.race([
      Promise.allSettled(jobs),
      new Promise((resolve) => setTimeout(() => resolve("timeout"), 8e3))
    ]);
    if (outcome === "timeout") console.warn(`Order ${order.ref}: notification email is taking too long, continuing.`);
    else outcome.forEach((r) => r.status === "rejected" && console.error(`Order ${order.ref}: email failed:`, r.reason));
  } catch (error) {
    console.error(`Order ${order.ref}: could not send notification emails:`, error);
  }
}
async function sendVerificationEmail(toEmail, otpCode) {
  await mailTransport().sendMail({
    from: `"Natura Coco Fresh" <${process.env.SMTP_USER}>`,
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
}
function hashOtp(email, otp) {
  return createHmac("sha256", tokenSecret).update(`${email}:${otp}`).digest("hex");
}
app.post("/api/auth/forgot-password/request-otp", async (req, res) => {
  const body = bodyOf(req);
  const email = text(body.email, 200).toLowerCase();
  const role = body.role === "admin" ? "admin" : "customer";
  if (!isValidEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });
  await enforceRateLimit(`otp-ip:${clientIp(req)}`, 10, 60 * 60 * 1e3, "Too many reset requests. Please try again later.");
  await enforceRateLimit(`otp-email:${role}:${email}`, 1, 60 * 1e3, "Please wait one minute before requesting another code.");
  const accountExists = role === "admin" ? await Admin_default.exists({ email }) : await Customer_default.exists({ email });
  const message = `If an account exists for ${email}, a 6-digit verification code has been sent. Please check your inbox and spam folder.`;
  if (!accountExists) return res.json({ success: true, message });
  const otp = randomInt(1e5, 1e6).toString();
  await PasswordReset_default.findOneAndUpdate(
    { email, role },
    { $set: { otpHash: hashOtp(email, otp), attempts: 0, expiresAt: new Date(Date.now() + 10 * 60 * 1e3) } },
    { upsert: true }
  );
  try {
    await sendVerificationEmail(email, otp);
  } catch (error) {
    console.error("[EMAIL ERROR] OTP email dispatch failed:", error);
    await PasswordReset_default.deleteOne({ email, role });
    return res.status(500).json({ error: "Unable to send verification email. Please try again later." });
  }
  return res.json({ success: true, message });
});
app.post("/api/auth/forgot-password/verify-reset", async (req, res) => {
  const body = bodyOf(req);
  const email = text(body.email, 200).toLowerCase();
  const otp = text(body.otp, 10);
  const newPassword = typeof body.newPassword === "string" ? body.newPassword.trim() : "";
  const role = body.role === "admin" ? "admin" : "customer";
  if (!isValidEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });
  if (!/^\d{6}$/.test(otp)) return res.status(400).json({ error: "Please enter the 6-digit code from your email." });
  if (!newPassword) return res.status(400).json({ error: "Please enter a new password." });
  const minLength = role === "admin" ? MIN_ADMIN_PASSWORD : MIN_CUSTOMER_PASSWORD;
  if (newPassword.length < minLength) {
    return res.status(400).json({ error: `Password must be at least ${minLength} characters.` });
  }
  const entry = await PasswordReset_default.findOne({ email, role });
  if (!entry || entry.expiresAt.getTime() < Date.now()) {
    return res.status(400).json({ error: "This code has expired or was not requested for this email. Please request a new code." });
  }
  if (entry.attempts >= 5) {
    await entry.deleteOne();
    return res.status(400).json({ error: "Too many incorrect attempts. Please request a new code." });
  }
  const expected = Buffer.from(entry.otpHash, "hex");
  const supplied = Buffer.from(hashOtp(email, otp), "hex");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    entry.attempts += 1;
    await entry.save();
    return res.status(400).json({ error: `The code you entered is not correct. You have ${Math.max(0, 5 - entry.attempts)} attempt(s) left.` });
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const update = { $set: { passwordHash }, $inc: { tokenVersion: 1 } };
  const updated = role === "admin" ? await Admin_default.findOneAndUpdate({ email }, update) : await Customer_default.findOneAndUpdate({ email }, update);
  await entry.deleteOne();
  if (!updated) return res.status(404).json({ error: "No account was found with this email address." });
  return res.json({
    success: true,
    message: role === "admin" ? "Admin password has been reset successfully!" : "Your password has been reset successfully! You can now sign in."
  });
});
app.post("/api/reset", requireAdmin, async (_req, res) => {
  const session = await Product_default.db.startSession();
  try {
    await session.withTransaction(async () => {
      await Product_default.deleteMany({}, { session });
      const seededAt = /* @__PURE__ */ new Date();
      await Product_default.insertMany(
        INITIAL_PRODUCTS.map((product) => ({ ...product, createdAt: seededAt, updatedAt: seededAt })),
        { session, timestamps: false }
      );
      await Category_default.deleteMany({}, { session });
      await Category_default.insertMany(
        CATEGORIES.map((category, index) => ({ ...category, sortOrder: index })),
        { session }
      );
    });
    return res.json({ success: true, message: "Products and categories restored to factory defaults." });
  } finally {
    await session.endSession();
  }
});
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});
app.use((err, _req, res, next) => {
  if (res.headersSent) return next(err);
  res.removeHeader("Vercel-CDN-Cache-Control");
  const error = err;
  if (err instanceof HttpError || err instanceof ImageUploadError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err instanceof OrderValidationError) {
    return res.status(400).json({ error: err.message });
  }
  if (error?.type === "entity.too.large" || error?.status === 413) {
    return res.status(413).json({ error: "Uploaded image or request is too large. Please use a smaller photo." });
  }
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid request data." });
  }
  if (error?.name === "ValidationError" || error?.name === "CastError") {
    return res.status(400).json({ error: "Some of the submitted information is invalid. Please check and try again." });
  }
  if (error?.code === 11e3) {
    return res.status(409).json({ error: "This record already exists." });
  }
  console.error("Unhandled API error:", err);
  return res.status(500).json({ error: "Something went wrong on the server. Please try again." });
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
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }
  await initDatabase();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`> Natura Coco server running on http://localhost:${PORT}`);
  });
}
if (!process.env.VERCEL) {
  startServer().catch((error) => {
    console.error("Server failed to start:", error);
    process.exit(1);
  });
}
var server_default = app;
export {
  server_default as default
};
