import type { PaymentMethodSetting } from './types';

export const DEFAULT_PAYMENT_METHODS: PaymentMethodSetting[] = [
  {
    id: 'bykea',
    title: 'Option 1 — Same-Day Delivery (Bykea)',
    label: 'Advance Payment',
    details: [
      'Same-day delivery',
      'Delivery charges confirmed after order placement',
      'Full advance payment required',
    ],
    deliveryFee: null,
    paymentStatus: 'Advance Payment Needed',
    orderMethod: 'Same-Day Delivery - Via Bykea (Advance Payment)',
    etaKarachi: 'Same-Day Via Bykea',
    etaNationwide: 'Same-Day Via Bykea',
    enabled: true,
  },
  {
    id: 'cod',
    title: 'Option 2 — Cash on Delivery (COD)',
    label: 'Pay on Delivery',
    details: [
      'Karachi: Next-day delivery — Rs. 200',
      'Nationwide: 4–5 working days — Rs. 200',
      'Pay when you receive your parcel',
    ],
    deliveryFee: 200,
    paymentStatus: 'Pending on Delivery (COD)',
    orderMethodKarachi: 'COD (Karachi) - Next-Day Delivery',
    orderMethodNationwide: 'COD (Nationwide) - 4 to 5 working days',
    etaKarachi: 'Next-Day Delivery',
    etaNationwide: '4–5 working days',
    enabled: true,
  },
  {
    id: 'bank-transfer',
    title: 'Option 3 — Bank Transfer',
    label: 'Meezan Bank Ltd',
    details: [
      'Account title: Natura Coco',
      'Account No: 10480113260342',
      'IBAN: PK08MEZN0010480113260342',
    ],
    deliveryFee: 200,
    paymentStatus: 'Awaiting Bank Transfer',
    orderMethod: 'Bank Transfer - Meezan Bank',
    etaKarachi: 'Next-Day Delivery',
    etaNationwide: '4–5 working days',
    enabled: true,
  },
];
