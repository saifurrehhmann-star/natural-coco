import type { PaymentMethodSetting } from './types';

/** Natura Coco delivers in Karachi only. Bank transfer is part of the Bykea option (advance payment). */
export const DEFAULT_PAYMENT_METHODS: PaymentMethodSetting[] = [
  {
    id: 'bykea',
    title: 'Option 1 — Same-Day Delivery (Bykea)',
    label: 'Advance Payment',
    details: [
      'Delivery within 45 minutes',
      'Delivery charges confirmed after order placement',
      'Payment to be made online in Advance',
    ],
    extraTitle: 'Bank Details:',
    extraDetails: [
      'Meezan Bank Ltd',
      'Account title: Natura Coco',
      'Account No: 10480113260342',
      'IBAN: PK08MEZN0010480113260342',
    ],
    deliveryFee: null,
    paymentStatus: 'Advance Payment Needed',
    orderMethod: 'Same-Day Delivery - Via Bykea (Advance Payment)',
    etaKarachi: 'Same-Day Via Bykea',
    enabled: true,
  },
  {
    id: 'cod',
    title: 'Option 2 — Cash on Delivery (COD)',
    label: 'Pay on Delivery',
    details: [
      'Order received before 11.00 am deliver on Same day',
      'Orders received after 11.00 am deliver on Next Day',
      'Delivery charges Rs. 200',
      'Pay when you receive the parcel.',
    ],
    deliveryFee: 200,
    paymentStatus: 'Pending on Delivery (COD)',
    orderMethod: 'Cash on Delivery (COD) - Karachi',
    etaKarachi: 'Same-Day / Next-Day Delivery',
    enabled: true,
  },
];
