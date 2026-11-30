import { useEffect, useState } from 'react';
import { MapPin, Check, X, ChevronDown, AlertCircle, Phone } from 'lucide-react';
import type { LocationState } from '@/types';
import { KARACHI_DELIVERY_AREAS } from '@/data';
import { cn } from '@/utils/cn';

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (next: Partial<LocationState>) => void;
  initial: LocationState;
  forceOpen?: boolean;
}

type Coverage = 'karachi' | 'nationwide';

export function LocationSelector({ open, onClose, onSave, initial, forceOpen }: Props) {
  const [coverage, setCoverage] = useState<Coverage>(initial.coverage ?? (initial.cityId === 'karachi' ? 'karachi' : 'nationwide'));
  const [deliveryArea, setDeliveryArea] = useState(initial.deliveryArea ?? '');
  const [phone, setPhone] = useState(initial.phone);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCoverage(initial.coverage ?? (initial.cityId === 'karachi' ? 'karachi' : 'nationwide'));
    setDeliveryArea(initial.deliveryArea ?? '');
    setPhone(initial.phone);
    setTouched(false);
  }, [open, initial]);

  if (!open) return null;

  const canSave = coverage === 'nationwide' || !!deliveryArea;
  const handleSave = () => {
    setTouched(true);
    if (!canSave) return;
    onSave({
      mode: 'delivery',
      coverage,
      cityId: coverage === 'karachi' ? 'karachi' : null,
      pickupId: null,
      deliveryArea: coverage === 'karachi' ? deliveryArea : '',
      phone,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-palm-950/50 backdrop-blur-sm touch-none animate-fadeIn" onClick={forceOpen ? undefined : onClose} />
      <div className="relative w-full sm:max-w-md bg-cream-50 rounded-t-4xl sm:rounded-4xl shadow-lift animate-sheetUp sm:animate-popIn max-h-[92dvh] overflow-y-auto touch-scroll no-scrollbar">
        <div className="sm:hidden flex justify-center pt-3 pb-1"><span className="h-1.5 w-12 rounded-full bg-palm-200" /></div>
        <div className="px-5 pb-5">
          <div className="flex items-start justify-between pt-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-palm-500">Delivery Location</p>
              <h2 className="mt-1 text-2xl font-extrabold text-palm-900">Where should we deliver?</h2>
            </div>
            {!forceOpen && <button onClick={onClose} className="rounded-full p-2 text-palm-500 hover:bg-palm-100" aria-label="Close"><X size={20} /></button>}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {([
              { id: 'karachi', title: 'Karachi', hint: 'Local delivery' },
              { id: 'nationwide', title: 'Nationwide', hint: 'Across Pakistan' },
            ] as const).map((option) => {
              const active = coverage === option.id;
              return (
                <button key={option.id} type="button" onClick={() => setCoverage(option.id)} className={cn('flex items-center gap-3 rounded-2xl border p-3 text-left transition', active ? 'border-palm-500 bg-palm-50 shadow-soft' : 'border-palm-200 bg-white hover:border-palm-300')}>
                  <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2', active ? 'border-palm-600 bg-palm-600 text-white' : 'border-palm-300 text-transparent')}><Check size={16} /></span>
                  <span><span className="block text-sm font-bold text-palm-900">{option.title}</span><span className="mt-0.5 block text-xs text-palm-500">{option.hint}</span></span>
                </button>
              );
            })}
          </div>

          {coverage === 'karachi' ? (
            <div className="mt-4">
              <label htmlFor="delivery-area" className="text-xs font-bold uppercase tracking-wider text-palm-500">Karachi Delivery Area</label>
              <div className="relative mt-1.5">
                <MapPin size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-palm-400" />
                <select id="delivery-area" value={deliveryArea} onChange={(e) => setDeliveryArea(e.target.value)} className={cn('w-full appearance-none rounded-2xl border bg-white py-3.5 pl-10 pr-10 text-base sm:text-sm font-medium text-palm-900 outline-none transition focus:border-palm-500', touched && !deliveryArea ? 'border-coral-400' : 'border-palm-200')}>
                  <option value="">Select your area</option>
                  {KARACHI_DELIVERY_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
                </select>
                <ChevronDown size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-palm-400" />
              </div>
              {touched && !deliveryArea && <p className="mt-2 flex items-center gap-1.5 text-xs text-coral-700"><AlertCircle size={14} />Please select your Karachi area.</p>}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl bg-palm-50 px-4 py-3 text-sm text-palm-700">Nationwide delivery includes products available across Pakistan.</p>
          )}

          <div className="mt-4">
            <label htmlFor="location-phone" className="text-xs font-bold uppercase tracking-wider text-palm-500">Phone Number</label>
            <div className="relative mt-1.5">
              <Phone size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-palm-400" />
              <input id="location-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03XX XXX XXXX" className="w-full rounded-2xl border border-palm-200 bg-white py-3.5 pl-10 pr-3 text-base sm:text-sm font-medium text-palm-900 outline-none transition focus:border-palm-500" />
            </div>
          </div>

          <button type="button" onClick={handleSave} disabled={!canSave} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-coral-500 py-4 text-base font-bold text-white shadow-soft transition hover:bg-coral-600 active:scale-95 disabled:opacity-50">Save Location</button>
        </div>
      </div>
    </div>
  );
}
