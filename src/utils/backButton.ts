import { useEffect, useRef } from 'react';

/*
 * Phone / browser Back button closes the open popup instead of leaving the site.
 *
 * While at least one popup is open, one extra history entry (the "guard") sits on top
 * of the page. Back removes that entry and closes the top-most popup; if another popup
 * is still open, a new guard is added. When the last popup is closed by its own X
 * button, the guard is removed again so the history stays as it was.
 */

interface Layer {
  close: () => void;
}

const GUARD_KEY = 'naturaPopup';
const layers: Layer[] = [];
let guardActive = false;
let ignorePops = 0;
let listening = false;
let syncTimer: number | undefined;

const onGuardEntry = () => !!(window.history.state as Record<string, unknown> | null)?.[GUARD_KEY];

function pushGuard() {
  if (guardActive) return;
  const state = (window.history.state as Record<string, unknown> | null) || {};
  window.history.pushState({ ...state, [GUARD_KEY]: true }, '');
  guardActive = true;
}

// Runs after React has finished opening/closing popups, so switching from one popup
// to another (cart -> checkout) keeps the same guard.
function sync() {
  syncTimer = undefined;
  if (layers.length > 0) {
    pushGuard();
    return;
  }
  if (!guardActive) return;
  guardActive = false;
  // Only step back over our own entry (not over e.g. a #section link opened meanwhile).
  if (onGuardEntry()) {
    ignorePops++;
    window.history.back();
  }
}

function scheduleSync() {
  if (syncTimer === undefined) syncTimer = window.setTimeout(sync, 0);
}

function onPopState() {
  if (ignorePops > 0) {
    ignorePops--;
    return;
  }
  if (onGuardEntry()) {
    // Back from a #section link above our guard: popups stay open.
    if (guardActive) return;
    // A left-over guard entry (e.g. after a #section link): skip it.
    ignorePops++;
    window.history.back();
    return;
  }
  if (!guardActive) return;
  guardActive = false; // Back used up the guard entry
  layers[layers.length - 1]?.close();
  scheduleSync();
}

/** Closes this popup when the phone/browser Back button is pressed while it is open. */
export function useCloseOnBack(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    if (!listening) {
      window.addEventListener('popstate', onPopState);
      listening = true;
    }
    const layer: Layer = { close: () => closeRef.current() };
    layers.push(layer);
    scheduleSync();
    return () => {
      const index = layers.indexOf(layer);
      if (index >= 0) layers.splice(index, 1);
      scheduleSync();
    };
  }, [open]);
}
