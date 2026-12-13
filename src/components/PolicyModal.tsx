import { useEffect } from 'react';
import { X } from 'lucide-react';

export type PolicyKind = 'privacy' | 'terms';

interface Props {
  kind: PolicyKind | null;
  onClose: () => void;
  storeName?: string;
  phone?: string;
  email?: string;
  freeShippingThreshold?: number;
}

interface PolicySection {
  heading: string;
  points: string[];
}

function privacySections(store: string, contact: string): PolicySection[] {
  return [
    {
      heading: 'What we collect',
      points: [
        'When you place an order: your name, mobile number, Karachi delivery area, delivery address and any order notes.',
        'When you create an account: your name, email, mobile number and (optionally) city and address. Your password is stored encrypted; nobody at the store can read it.',
        'Basic website usage (pages visited, products viewed) through Google Analytics and similar tools, to understand what customers like.',
      ],
    },
    {
      heading: 'How we use it',
      points: [
        'To prepare, deliver and confirm your order, and to contact you about it by phone, WhatsApp or email.',
        'To show your order history and keep your account details ready for faster checkout.',
        'To improve our products and website.',
      ],
    },
    {
      heading: 'Sharing',
      points: [
        `${store} does not sell or rent your personal information.`,
        'Your name, phone number and address are shared with the rider or delivery partner (for example Bykea) only to deliver your order.',
      ],
    },
    {
      heading: 'Payments',
      points: [
        'We do not collect card details on this website. Orders are paid by Cash on Delivery or by online/bank transfer made directly to our bank account.',
      ],
    },
    {
      heading: 'Your choices',
      points: [
        'You can update your profile and change your password from your account at any time.',
        `To delete your account or your data, contact us at ${contact}.`,
      ],
    },
  ];
}

function termsSections(store: string, contact: string, freeShippingThreshold?: number): PolicySection[] {
  return [
    {
      heading: 'Orders',
      points: [
        `${store} currently delivers within Karachi only.`,
        'An order is confirmed once we accept it. We may contact you to confirm details, and we may cancel an order if a product is unavailable or the details cannot be confirmed.',
        'Prices are in Pakistani Rupees and include the GST shown at checkout. Prices and availability can change without notice.',
      ],
    },
    {
      heading: 'Delivery',
      points: [
        'Same-Day Delivery (Bykea): delivery charges are confirmed after the order is placed, and full payment is needed in advance.',
        'Cash on Delivery: orders received before 11:00 am are delivered the same day; later orders are delivered the next day. A delivery charge applies as shown at checkout.',
        ...(freeShippingThreshold ? [`Delivery is free on orders above Rs. ${freeShippingThreshold.toLocaleString('en-PK')} where shown at checkout.`] : []),
        'Delivery times are estimates and can be affected by weather, traffic or other events outside our control.',
      ],
    },
    {
      heading: 'Payment',
      points: [
        'For advance payment, send the payment screenshot with your order number on WhatsApp. Your order is processed after the payment is confirmed.',
        'For Cash on Delivery, please keep the exact amount ready when the order arrives.',
      ],
    },
    {
      heading: 'Fresh products, returns and refunds',
      points: [
        'Our coconuts and juices are fresh, natural products. Please check your order when it arrives.',
        'If an item is damaged, spoiled or missing, tell us within 24 hours with a photo. We will replace the item or refund its price.',
        'Because the products are perishable, we cannot take back items that were delivered in good condition.',
        'You can cancel an order free of charge before it is sent out for delivery.',
      ],
    },
    {
      heading: 'Vouchers',
      points: ['Discount codes can be changed or withdrawn at any time and cannot be exchanged for cash.'],
    },
    {
      heading: 'Contact',
      points: [`Questions about an order or these terms: ${contact}.`],
    },
  ];
}

/** Privacy Policy and Terms of Service, shown in a window over the page. */
export function PolicyModal({ kind, onClose, storeName = 'Natura Coco', phone, email, freeShippingThreshold }: Props) {
  useEffect(() => {
    if (!kind) return;
    // Escape closes only this window, not the checkout underneath it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [kind, onClose]);

  if (!kind) return null;
  const contact = [phone, email].filter(Boolean).join(' or ') || 'our WhatsApp number';
  const title = kind === 'privacy' ? 'Privacy Policy' : 'Terms of Service';
  const sections = kind === 'privacy' ? privacySections(storeName, contact) : termsSections(storeName, contact, freeShippingThreshold);

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-palm-950/60 backdrop-blur-sm touch-none animate-fadeIn" onClick={onClose} />
      <div className="relative w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto touch-scroll no-scrollbar rounded-t-4xl sm:rounded-4xl bg-cream-50 shadow-lift animate-sheetUp sm:animate-popIn">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-palm-100 bg-cream-50/95 px-5 py-4 backdrop-blur">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-palm-500">{storeName}</p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-palm-900">{title}</h2>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-palm-500 hover:bg-palm-100" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="space-y-5 px-5 py-5 pb-safe text-sm leading-relaxed text-palm-800">
          {sections.map((section) => (
            <section key={section.heading}>
              <h3 className="font-extrabold text-palm-900">{section.heading}</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {section.points.map((point) => <li key={point}>{point}</li>)}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
