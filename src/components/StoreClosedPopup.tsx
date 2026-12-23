import { useEffect } from 'react';
import { Clock } from 'lucide-react';
import { useCloseOnBack } from '@/utils/backButton';

interface Props {
  open: boolean;
  /** The closed notice, e.g. "Store closed — we take orders daily from 11:00 AM to 12:30 AM." */
  message: string;
  onClose: () => void;
}

/** Shown once per visit when the store is closed, so customers know before they shop. */
export function StoreClosedPopup({ open, message, onClose }: Props) {
  useCloseOnBack(open, onClose);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  // The title already says "Store Closed", so the built-in prefix is not repeated below it.
  const detail = message.replace(/^store closed\s*[—-]\s*/i, '');
  const text = detail.charAt(0).toUpperCase() + detail.slice(1);

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Store Closed">
      <div className="absolute inset-0 bg-palm-950/60 backdrop-blur-sm touch-none animate-fadeIn" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-4xl bg-cream-50 p-6 text-center shadow-lift animate-popIn">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-coral-500 text-white">
          <Clock size={28} />
        </span>
        <h2 className="mt-4 text-xl sm:text-2xl font-extrabold text-palm-900">Store Closed</h2>
        <p className="mt-2 text-sm leading-relaxed text-palm-700">{text}</p>
        <p className="mt-1 text-xs text-palm-500">You can still browse our products.</p>
        <button type="button" onClick={onClose} className="btn-primary mt-5 w-full py-3.5" autoFocus>
          OK
        </button>
      </div>
    </div>
  );
}
