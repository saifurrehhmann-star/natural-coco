import { useEffect, useState } from 'react';
import { User, LogOut, Package, Pencil, KeyRound, ChevronDown, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import type { Customer, CustomerOrderSummary, OrderStage } from '@/types';
import { changeMyPassword, fetchMyOrders, updateMyProfile } from '@/api';
import { DELIVERY_CITIES } from '@/data';
import { rs } from '@/utils/format';
import { cn } from '@/utils/cn';

interface Props {
  customer: Customer;
  onClose: () => void;
  onLogout?: () => void;
  /** Called with the saved profile so the rest of the site shows the new details. */
  onProfileSaved?: (customer: Customer) => void;
}

const STAGE_LABEL: Record<OrderStage, string> = {
  placed: 'Order Placed',
  prep: 'Preparing',
  transit: 'On the Way',
  delivered: 'Delivered',
};

const STAGE_STYLE: Record<OrderStage, string> = {
  placed: 'bg-amber-100 text-amber-800',
  prep: 'bg-blue-100 text-blue-800',
  transit: 'bg-coral-100 text-coral-700',
  delivered: 'bg-palm-100 text-palm-800',
};

type Section = 'orders' | 'profile' | 'password' | null;

/** The signed-in customer's account: their orders, profile and password. */
export function CustomerAccountPanel({ customer, onClose, onLogout, onProfileSaved }: Props) {
  const [section, setSection] = useState<Section>('orders');

  return (
    <div className="py-2 space-y-4">
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-palm-100 text-palm-800">
          <User size={30} className="text-palm-700" />
        </div>
        <h3 className="mt-2 font-display text-lg font-extrabold text-palm-900">Signed in as {customer.name}</h3>
        <p className="mt-1 text-xs text-palm-600 break-all">
          {customer.email} · {customer.phone}
        </p>
        {customer.city && <p className="text-[11px] text-palm-500 mt-0.5">{customer.city}</p>}
      </div>

      <div className="space-y-2.5 text-left">
        <AccountSection icon={<Package size={16} />} title="My Orders" open={section === 'orders'} onToggle={() => setSection(section === 'orders' ? null : 'orders')}>
          <MyOrders />
        </AccountSection>
        <AccountSection icon={<Pencil size={16} />} title="Edit Profile" open={section === 'profile'} onToggle={() => setSection(section === 'profile' ? null : 'profile')}>
          <ProfileForm customer={customer} onSaved={onProfileSaved} />
        </AccountSection>
        <AccountSection icon={<KeyRound size={16} />} title="Change Password" open={section === 'password'} onToggle={() => setSection(section === 'password' ? null : 'password')}>
          <PasswordForm />
        </AccountSection>
      </div>

      <div className="flex flex-col gap-2 pt-1">
        <button type="button" onClick={onClose} className="btn-primary py-3 text-xs font-bold w-full cursor-pointer">
          Continue Shopping
        </button>
        {onLogout && (
          <button
            type="button"
            onClick={() => {
              onLogout();
              onClose();
            }}
            className="btn-ghost py-2.5 text-xs font-bold text-coral-600 hover:text-coral-700 w-full flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut size={15} /> Sign Out of Account
          </button>
        )}
      </div>
    </div>
  );
}

function AccountSection({ icon, title, open, onToggle, children }: { icon: React.ReactNode; title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-palm-200 bg-white">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2 px-4 py-3 text-sm font-extrabold text-palm-900 cursor-pointer">
        <span className="text-palm-600">{icon}</span>
        <span className="flex-1 text-left">{title}</span>
        <ChevronDown size={16} className={cn('text-palm-400 transition', open && 'rotate-180')} />
      </button>
      {open && <div className="border-t border-palm-100 px-4 py-3">{children}</div>}
    </div>
  );
}

function Message({ error, success }: { error?: string; success?: string }) {
  if (error) return <p className="flex items-center gap-1.5 rounded-xl bg-coral-50 px-3 py-2 text-xs font-semibold text-coral-700"><AlertCircle size={14} className="shrink-0" />{error}</p>;
  if (success) return <p className="flex items-center gap-1.5 rounded-xl bg-palm-50 px-3 py-2 text-xs font-semibold text-palm-700"><CheckCircle2 size={14} className="shrink-0" />{success}</p>;
  return null;
}

function MyOrders() {
  const [orders, setOrders] = useState<CustomerOrderSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchMyOrders()
      .then((list) => active && setOrders(list))
      .catch((err: Error) => active && setError(err.message || 'Could not load your orders.'));
    return () => {
      active = false;
    };
  }, []);

  if (error) return <Message error={error} />;
  if (!orders) return <p className="flex items-center gap-2 text-xs text-palm-500"><Loader2 size={14} className="animate-spin" /> Loading your orders…</p>;
  if (!orders.length) return <p className="text-xs text-palm-500">You have not placed any orders yet.</p>;

  return (
    <ul className="max-h-72 space-y-2.5 overflow-y-auto touch-scroll pr-1">
      {orders.map((order) => (
        <li key={order.ref} className="rounded-xl border border-palm-100 bg-cream-50/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-palm-900">{order.ref}</span>
            <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide', STAGE_STYLE[order.stage] || STAGE_STYLE.placed)}>
              {STAGE_LABEL[order.stage] || order.stage}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-palm-500">{order.placedAt}</p>
          <p className="mt-1 text-xs text-palm-700 line-clamp-2">
            {order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
          </p>
          <div className="mt-1.5 flex items-center justify-between text-xs">
            <span className="text-palm-500 truncate pr-2">{order.paymentStatus}</span>
            <span className="font-extrabold text-coral-600 shrink-0">{rs(order.total)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ProfileForm({ customer, onSaved }: { customer: Customer; onSaved?: (customer: Customer) => void }) {
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone);
  const [city, setCity] = useState(customer.city || 'Karachi');
  const [address, setAddress] = useState(customer.address || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!name.trim()) return setError('Please enter your full name.');
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) return setError('Please enter a valid mobile number (e.g. 03XX XXX XXXX).');
    setSaving(true);
    try {
      const updated = await updateMyProfile({ name: name.trim(), phone: phone.trim(), city, address: address.trim() });
      onSaved?.(updated);
      setSuccess('Your profile has been saved.');
    } catch (err) {
      setError((err as Error).message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-2.5">
      <Field label="Full Name"><input value={name} onChange={(e) => setName(e.target.value)} className="checkout-input py-2.5 text-base sm:text-xs" autoComplete="name" /></Field>
      <Field label="Mobile Number"><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className="checkout-input py-2.5 text-base sm:text-xs" autoComplete="tel" /></Field>
      <Field label="City">
        <select value={city} onChange={(e) => setCity(e.target.value)} className="checkout-input py-2.5 text-base sm:text-xs font-bold cursor-pointer">
          {DELIVERY_CITIES.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          {city && !DELIVERY_CITIES.some((c) => c.name === city) && <option value={city}>{city}</option>}
        </select>
      </Field>
      <Field label="Delivery Address"><textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} className="checkout-input py-2.5 text-base sm:text-xs" autoComplete="street-address" /></Field>
      <p className="text-[11px] text-palm-500">Email ({customer.email}) is used to sign in and cannot be changed here.</p>
      <Message error={error} success={success} />
      <button type="submit" disabled={saving} className="btn-primary w-full py-2.5 text-xs font-bold disabled:opacity-60 cursor-pointer">
        {saving ? 'Saving...' : 'Save Profile'}
      </button>
    </form>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!current) return setError('Please enter your current password.');
    if (next.trim().length < 6) return setError('New password must be at least 6 characters.');
    if (next !== confirm) return setError('The new passwords do not match.');
    setSaving(true);
    try {
      setSuccess(await changeMyPassword(current, next));
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setError((err as Error).message || 'Could not change your password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-2.5">
      <Field label="Current Password"><input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} className="checkout-input py-2.5 text-base sm:text-xs" autoComplete="current-password" /></Field>
      <Field label="New Password"><input type="password" value={next} onChange={(e) => setNext(e.target.value)} className="checkout-input py-2.5 text-base sm:text-xs" autoComplete="new-password" placeholder="At least 6 characters" /></Field>
      <Field label="Confirm New Password"><input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="checkout-input py-2.5 text-base sm:text-xs" autoComplete="new-password" /></Field>
      <Message error={error} success={success} />
      <button type="submit" disabled={saving} className="btn-primary w-full py-2.5 text-xs font-bold disabled:opacity-60 cursor-pointer">
        {saving ? 'Saving...' : 'Change Password'}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] font-bold uppercase tracking-wider text-palm-700 block mb-1">{label}</span>
      {children}
    </label>
  );
}
