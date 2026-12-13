import { useEffect, useState } from 'react';
import { Bell, KeyRound, Save, Share2 } from 'lucide-react';
import type { StoreSettings } from '@/types';
import { changeAdminPassword } from '@/api';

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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWhatsapp(settings.whatsapp || '');
    setOrderNotifyEmail(settings.orderNotifyEmail || '');
    setFacebookUrl(settings.facebookUrl || '');
    setInstagramUrl(settings.instagramUrl || '');
    setTwitterUrl(settings.twitterUrl || '');
  }, [settings.whatsapp, settings.orderNotifyEmail, settings.facebookUrl, settings.instagramUrl, settings.twitterUrl]);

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
      });
      showToast('WhatsApp, order notifications and social links saved!');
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
            <h3 className="font-display text-base font-extrabold text-palm-900">WhatsApp, Order Alerts &amp; Social Links</h3>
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
      </div>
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
