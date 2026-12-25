import { useEffect, useState } from 'react';
import { Bell, Clock, KeyRound, Plus, Save, Share2, Sparkles, Volume2 } from 'lucide-react';
import type { StoreHours, StoreSettings } from '@/types';
import { changeAdminPassword } from '@/api';
import { formatTime, isStoreOpen, pakistanMinutes, resolveStoreHours, storeClosedMessage } from '@/utils/storeHours';
import { cn } from '@/utils/cn';
import { loadOrderSound, playOrderSound, saveOrderSound, stopOrderSound, type OrderSoundSettings } from '@/utils/orderSound';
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

/** Daily ordering hours (Pakistan time) and a manual "closed now" switch, with their own Save button. */
export function AdminStoreHours({ settings, onSaveSettings, showToast }: Props) {
  const [hours, setHours] = useState<StoreHours>(() => resolveStoreHours(settings.storeHours));
  const [saving, setSaving] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    setHours(resolveStoreHours(settings.storeHours));
  }, [settings.storeHours]);

  // Refreshes the "right now" line every half minute.
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const update = (patch: Partial<StoreHours>) => setHours((current) => ({ ...current, ...patch }));
  const saved = resolveStoreHours(settings.storeHours);
  const openNow = isStoreOpen(saved);
  const closedReason = saved.closedNow ? 'Shift is OFF.' : 'outside store timing.';
  const minutes = pakistanMinutes();
  const nowLabel = formatTime(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);

  const save = async () => {
    if (!onSaveSettings) return;
    if (!hours.open || !hours.close) return showToast('⚠️ Please choose both an opening and a closing time.', 5000);
    setSaving(true);
    try {
      // The shift is switched on its own (instantly), so keep its saved state here.
      await onSaveSettings({ storeHours: { ...hours, closedNow: saved.closedNow, closedMessage: hours.closedMessage.trim() } });
      showToast(
        hours.enabled
            ? `Store timing saved: orders are taken daily from ${formatTime(hours.open)} to ${formatTime(hours.close)}.`
            : 'Store timing is off: orders are taken all day.',
        6000
      );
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
          <Clock size={18} className="text-palm-700" />
          <div>
            <h3 className="font-display text-base font-extrabold text-palm-900">Store Timing</h3>
            <p className="text-xs text-palm-500">Orders are accepted only during these hours (Pakistan time). Outside them the website shows "Store closed".</p>
          </div>
        </div>
        <button type="button" onClick={save} disabled={saving} className="btn-primary flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-50">
          <Save size={14} />
          {saving ? 'Saving...' : 'Save Timing'}
        </button>
      </div>

      <p className={`rounded-xl px-3 py-2 text-xs font-bold ${openNow ? 'bg-palm-50 text-palm-800' : 'bg-coral-50 text-coral-700'}`}>
        Right now ({nowLabel} Pakistan time): {openNow ? 'OPEN — customers can place orders.' : `CLOSED — customers cannot place orders: ${closedReason}`}
      </p>

      <SwitchRow
        label="Use store timing"
        description={hours.enabled ? 'On: orders only between the opening and closing time.' : 'Off: orders are taken all day.'}
        checked={hours.enabled}
        onChange={(enabled) => update({ enabled })}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold text-palm-700">
          <span>Opening time</span>
          <input type="time" value={hours.open} onChange={(e) => update({ open: e.target.value })} disabled={!hours.enabled} className="checkout-input mt-1.5 py-2 text-base sm:text-xs disabled:opacity-50" />
        </label>
        <label className="text-xs font-bold text-palm-700">
          <span>Closing time</span>
          <input type="time" value={hours.close} onChange={(e) => update({ close: e.target.value })} disabled={!hours.enabled} className="checkout-input mt-1.5 py-2 text-base sm:text-xs disabled:opacity-50" />
          <span className="mt-1 block text-[11px] font-medium text-palm-500">A closing time after midnight works too, e.g. 11:00 AM to 12:30 AM.</span>
        </label>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-palm-100 bg-cream-50/60 px-3.5 py-3">
        <div>
          <p className="text-sm font-extrabold text-palm-900">Shift</p>
          <p className="text-xs text-palm-500">
            {saved.closedNow
              ? 'OFF: no orders are taken, even inside the timing. Customers see "We are not taking any orders right now".'
              : 'ON: orders are taken during the store timing. Turn it OFF when you are too busy.'}{' '}
            Saved at once; the same button is at the top of the admin panel.
          </p>
        </div>
        <AdminShiftButton settings={settings} onSaveSettings={onSaveSettings} showToast={showToast} />
      </div>

      <label className="block text-xs font-bold text-palm-700">
        <span>Message shown outside store timing (optional)</span>
        <input
          value={hours.closedMessage}
          maxLength={200}
          onChange={(e) => update({ closedMessage: e.target.value })}
          placeholder={storeClosedMessage({ ...hours, closedNow: false, closedMessage: '' })}
          className="checkout-input mt-1.5 py-2 text-base sm:text-xs"
        />
        <span className="mt-1 block text-[11px] font-medium text-palm-500">Leave empty to show the message above with your timing. When the shift is OFF customers see: "We are not taking any orders right now, please try after some time."</span>
      </label>
    </section>
  );
}

/**
 * One-tap "Shift ON / OFF" switch (the store's closedNow setting). OFF: the website takes no
 * orders, whatever the timing. Saved immediately; turning it OFF asks for confirmation.
 */
export function AdminShiftButton({ settings, onSaveSettings, showToast }: Props) {
  const hours = resolveStoreHours(settings.storeHours);
  const on = !hours.closedNow;
  const [saving, setSaving] = useState(false);

  const toggle = async () => {
    if (!onSaveSettings || saving) return;
    if (on && !window.confirm('Turn the shift OFF?\n\nCustomers will not be able to place orders until you turn it back ON.')) return;
    setSaving(true);
    try {
      await onSaveSettings({ storeHours: { ...hours, closedNow: on } });
      const outsideTiming = !on && !isStoreOpen({ ...hours, closedNow: false });
      showToast(
        on
          ? '🔴 Shift OFF — the website is not taking orders.'
          : outsideTiming
            ? `🟢 Shift ON — orders start at the opening time (${formatTime(hours.open)}).`
            : '🟢 Shift ON — the website is taking orders again.',
        6000
      );
    } catch {
      /* the error is already shown in the toast */
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={saving || !onSaveSettings}
      aria-label={on ? 'Shift ON — tap to turn the shift off' : 'Shift OFF — tap to turn the shift on'}
      title={on ? 'Orders are being taken. Tap to stop taking orders.' : 'Not taking orders. Tap to start taking orders.'}
      className={cn(
        'flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-extrabold transition disabled:opacity-60',
        on ? 'border border-palm-200 bg-palm-50 text-palm-800 hover:bg-palm-100' : 'bg-coral-500 text-white shadow-soft hover:bg-coral-600'
      )}
    >
      <span className={cn('h-2.5 w-2.5 rounded-full', on ? 'bg-palm-500 animate-pulse' : 'bg-white')} />
      {saving ? 'Saving…' : on ? 'Shift ON' : 'Shift OFF'}
    </button>
  );
}

/** How the admin panel rings for a new order on this device. Saved in this browser only. */
export function AdminOrderSound({ showToast }: Pick<Props, 'showToast'>) {
  const [sound, setSound] = useState<OrderSoundSettings>(loadOrderSound);

  const update = (patch: Partial<OrderSoundSettings>) => {
    const next = { ...sound, ...patch };
    setSound(next);
    saveOrderSound(next);
    stopOrderSound();
  };

  const test = () => {
    if (!sound.enabled) return showToast('Sound is off. Switch it on to hear the alert.');
    playOrderSound(sound);
    if (sound.repeat === 'until') showToast('Ringing… click or tap anywhere to stop.', 4000);
  };

  return (
    <section className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-palm-100 pb-3">
        <div className="flex items-center gap-2">
          <Volume2 size={18} className="text-palm-700" />
          <div>
            <h3 className="font-display text-base font-extrabold text-palm-900">New Order Sound</h3>
            <p className="text-xs text-palm-500">Rings when a new order arrives while this admin panel is open. Saved on this device only, changes apply at once.</p>
          </div>
        </div>
        <button type="button" onClick={test} className="rounded-full border border-palm-300 px-4 py-2 text-xs font-bold text-palm-800 hover:bg-palm-50 cursor-pointer">
          ▶ Test Sound
        </button>
      </div>

      <SwitchRow label="Sound on" description={sound.enabled ? 'On: a new order rings on this device.' : 'Off: only the on-screen message is shown.'} checked={sound.enabled} onChange={(enabled) => update({ enabled })} />

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold text-palm-700">
          <span>Volume</span>
          <select value={sound.volume} onChange={(e) => update({ volume: e.target.value as OrderSoundSettings['volume'] })} disabled={!sound.enabled} className="checkout-input mt-1.5 py-2 text-base sm:text-xs disabled:opacity-50">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High (loud)</option>
          </select>
        </label>
        <label className="text-xs font-bold text-palm-700">
          <span>How long it rings</span>
          <select value={sound.repeat} onChange={(e) => update({ repeat: e.target.value as OrderSoundSettings['repeat'] })} disabled={!sound.enabled} className="checkout-input mt-1.5 py-2 text-base sm:text-xs disabled:opacity-50">
            <option value="once">Once</option>
            <option value="three">3 times</option>
            <option value="until">Keep ringing until I click (max 3 min)</option>
          </select>
        </label>
      </div>
      <p className="text-[11px] font-medium text-palm-500">
        Tip: keep the admin panel open in a browser tab (it can be in the background) and the device's volume up. New orders are checked every 30 seconds.
      </p>
    </section>
  );
}

function SwitchRow({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-palm-100 bg-cream-50/60 px-3.5 py-3">
      <div>
        <p className="text-sm font-extrabold text-palm-900">{label}</p>
        <p className="text-xs text-palm-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition ${checked ? 'bg-palm-600' : 'bg-palm-200'}`}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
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
