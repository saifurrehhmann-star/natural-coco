import { useEffect, useState } from 'react';
import { Bell, KeyRound, Plus, Save, Share2, Sparkles } from 'lucide-react';
import type { StoreSettings } from '@/types';
import { changeAdminPassword } from '@/api';
import { DEFAULT_PROMISE_STRIP, PROMISE_STRIP_MAX_LENGTH, PROMISE_STRIP_SIZE, promiseStripLines } from '@/utils/promiseStrip';

interface Props {
  settings: StoreSettings;
  onSaveSettings?: (settings: Partial<StoreSettings>) => Promise<unknown>;
  showToast: (message: string, duration?: number) => void;
}

/** WhatsApp number, new-order email and social links: one card with its own Save button. */
export function AdminContactSettings({ settings, onSaveSettings, showToast }: Props) {
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp || '');
  const [orderNotifyEmail, setOrderNotifyEmail] = useState(settings.orderNotifyEmail || '');
  const [facebookUrl, setFacebookUrl] = useState(settings.facebookUrl || '');
  const [instagramUrl, setInstagramUrl] = useState(settings.instagramUrl || '');
  const [twitterUrl, setTwitterUrl] = useState(settings.twitterUrl || '');
  const [addressMapUrl, setAddressMapUrl] = useState(settings.addressMapUrl || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWhatsapp(settings.whatsapp || '');
    setOrderNotifyEmail(settings.orderNotifyEmail || '');
    setFacebookUrl(settings.facebookUrl || '');
    setInstagramUrl(settings.instagramUrl || '');
    setTwitterUrl(settings.twitterUrl || '');
    setAddressMapUrl(settings.addressMapUrl || '');
  }, [settings.whatsapp, settings.orderNotifyEmail, settings.facebookUrl, settings.instagramUrl, settings.twitterUrl, settings.addressMapUrl]);

  const save = async () => {
    if (!onSaveSettings) return;
    setSaving(true);
    try {
      await onSaveSettings({
        whatsapp: whatsapp.trim(),
        orderNotifyEmail: orderNotifyEmail.trim(),
        facebookUrl: facebookUrl.trim(),
        instagramUrl: instagramUrl.trim(),
        twitterUrl: twitterUrl.trim(),
        addressMapUrl: addressMapUrl.trim(),
      });
      showToast('WhatsApp, order notifications, map and social links saved!');
    } catch {
      /* the error is already shown in the toast */
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-palm-100 pb-3">
        <div className="flex items-center gap-2">
          <Bell size={18} className="text-palm-700" />
          <div>
            <h3 className="font-display text-base font-extrabold text-palm-900">WhatsApp, Order Alerts, Map &amp; Social Links</h3>
            <p className="text-xs text-palm-500">Where new orders are emailed, and the links shown in the website footer.</p>
          </div>
        </div>
        <button type="button" onClick={save} disabled={saving} className="btn-primary flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-50">
          <Save size={14} />
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="WhatsApp number" value={whatsapp} onChange={setWhatsapp} placeholder="+92 3XX XXXXXXX" hint="Used for the footer WhatsApp link and payment screenshots." />
        <Input label="Email for new orders" value={orderNotifyEmail} onChange={setOrderNotifyEmail} placeholder="Leave empty to use the store's sending email" hint="Every new order is emailed here." type="email" />
        <Input label="Facebook page link" value={facebookUrl} onChange={setFacebookUrl} placeholder="https://facebook.com/..." icon />
        <Input label="Instagram link" value={instagramUrl} onChange={setInstagramUrl} placeholder="https://instagram.com/..." icon />
        <Input label="Twitter / X link" value={twitterUrl} onChange={setTwitterUrl} placeholder="https://x.com/..." icon hint="An empty link hides its icon in the footer." />
        <Input label="Google Maps link (store address)" value={addressMapUrl} onChange={setAddressMapUrl} placeholder="https://maps.app.goo.gl/..." hint="Clicking the address in the footer opens this map. Leave empty to show the address as plain text." />
      </div>
    </section>
  );
}

/** The strip under the hero banner: a few short lines with their own Save button. */
export function AdminPromiseStrip({ settings, onSaveSettings, showToast }: Props) {
  const initial = () => {
    const lines = Array.isArray(settings.promiseStrip) ? settings.promiseStrip : DEFAULT_PROMISE_STRIP;
    return Array.from({ length: PROMISE_STRIP_SIZE }, (_, i) => lines[i] || '');
  };
  const [lines, setLines] = useState<string[]>(initial);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLines(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.promiseStrip]);

  const save = async () => {
    if (!onSaveSettings) return;
    setSaving(true);
    try {
      await onSaveSettings({ promiseStrip: lines.map((line) => line.trim()) });
      showToast(lines.some((line) => line.trim()) ? 'Banner strip saved and live on the homepage!' : 'Banner strip is now hidden on the homepage.');
    } catch {
      /* the error is already shown in the toast */
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-palm-100 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-palm-700" />
          <div>
            <h3 className="font-display text-base font-extrabold text-palm-900">Strip Under the Banner</h3>
            <p className="text-xs text-palm-500">The green strip shown below the hero banner. An empty line is hidden; leave all empty to hide the strip.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setLines([...DEFAULT_PROMISE_STRIP])} className="rounded-full border border-palm-300 px-4 py-2 text-xs font-bold text-palm-800 hover:bg-palm-50 cursor-pointer">
            Reset to Default
          </button>
          <button type="button" onClick={save} disabled={saving} className="btn-primary flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-50">
            <Save size={14} />
            {saving ? 'Saving...' : 'Save Strip'}
          </button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {lines.map((line, index) => (
          <label key={index} className="text-xs font-bold text-palm-700">
            <span>Line {index + 1}</span>
            <input
              value={line}
              maxLength={PROMISE_STRIP_MAX_LENGTH}
              onChange={(e) => setLines(lines.map((l, i) => (i === index ? e.target.value : l)))}
              placeholder={DEFAULT_PROMISE_STRIP[index]}
              className="checkout-input mt-1.5 py-2 text-base sm:text-xs"
            />
            {!line.trim() ? (
              <span className="mt-1 block text-[11px] font-medium text-palm-500">Empty: hidden on the website.</span>
            ) : line.includes('{amount}') ? (
              <span className="mt-1 block text-[11px] font-medium text-palm-500">
                Website shows: <span className="font-bold text-palm-800">{promiseStripLines([line], settings.freeShippingThreshold)[0]}</span>
              </span>
            ) : null}
          </label>
        ))}
      </div>
      <p className="text-[11px] font-medium text-palm-500">
        Tip: <code className="rounded bg-palm-50 px-1 font-bold text-palm-700">{'{amount}'}</code> is replaced on the website by the Free Delivery Threshold from Website Settings (now Rs. {settings.freeShippingThreshold.toLocaleString('en-US')}), so the strip updates by itself when you change that amount.
      </p>
    </section>
  );
}

/** On/off switch for the "+" quick-add button on the website's product cards. */
export function AdminQuickAddToggle({ settings, onSaveSettings, showToast }: Props) {
  const enabled = settings.quickAddEnabled !== false;
  const [saving, setSaving] = useState(false);

  const toggle = async () => {
    if (!onSaveSettings || saving) return;
    setSaving(true);
    try {
      await onSaveSettings({ quickAddEnabled: !enabled });
      showToast(!enabled ? 'The "+" button is now shown on product cards.' : 'The "+" button is now hidden. Customers open the product to add it to the cart.');
    } catch {
      /* the error is already shown in the toast */
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-palm-200/80 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between shadow-soft">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-coral-500 text-white"><Plus size={18} /></span>
        <div>
          <h3 className="text-sm font-extrabold text-palm-900">Quick Add "+" button on product cards</h3>
          <p className="text-xs text-palm-500">{enabled ? 'On: customers can add a product straight from its card.' : 'Off: customers open the product and add it from there.'}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label='Show the "+" quick-add button'
        onClick={toggle}
        disabled={saving}
        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center self-end rounded-full transition disabled:opacity-60 sm:self-auto ${enabled ? 'bg-palm-600' : 'bg-palm-200'}`}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </section>
  );
}

/** Lets the signed-in admin change their own password. */
export function AdminPasswordSettings({ showToast }: Pick<Props, 'showToast'>) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!current) return setError('Please enter your current password.');
    if (next.length < 14) return setError('New password must be at least 14 characters.');
    if (next !== confirm) return setError('The new passwords do not match.');
    setSaving(true);
    try {
      const message = await changeAdminPassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      showToast(`${message} Use the new password next time you sign in.`, 6000);
    } catch (err) {
      setError((err as Error).message || 'Could not change the password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-4">
      <div className="flex items-center gap-2 border-b border-palm-100 pb-3">
        <KeyRound size={18} className="text-palm-700" />
        <div>
          <h3 className="font-display text-base font-extrabold text-palm-900">Admin Password</h3>
          <p className="text-xs text-palm-500">Change the password you use to sign in to this panel.</p>
        </div>
      </div>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-3">
        <Input label="Current password" value={current} onChange={setCurrent} type="password" autoComplete="current-password" />
        <Input label="New password" value={next} onChange={setNext} type="password" autoComplete="new-password" placeholder="At least 14 characters" />
        <Input label="Confirm new password" value={confirm} onChange={setConfirm} type="password" autoComplete="new-password" />
        {error && <p className="sm:col-span-3 rounded-xl bg-coral-50 px-3 py-2 text-xs font-semibold text-coral-700">{error}</p>}
        <div className="sm:col-span-3">
          <button type="submit" disabled={saving} className="btn-primary px-5 py-2.5 text-xs font-bold disabled:opacity-50">
            {saving ? 'Saving...' : 'Change Password'}
          </button>
        </div>
      </form>
    </section>
  );
}

function Input({
  label,
  value,
  onChange,
  placeholder,
  hint,
  type = 'text',
  autoComplete,
  icon,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  type?: string;
  autoComplete?: string;
  icon?: boolean;
}) {
  return (
    <label className="text-xs font-bold text-palm-700">
      <span className="flex items-center gap-1">{icon && <Share2 size={12} className="text-palm-500" />}{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} className="checkout-input mt-1.5 py-2 text-base sm:text-xs" />
      {hint && <span className="mt-1 block text-[11px] font-medium text-palm-500">{hint}</span>}
    </label>
  );
}
