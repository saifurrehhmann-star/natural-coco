import { useEffect, useState } from 'react';
import type { StoreHours } from '@/types';
import { isStoreOpen } from '@/utils/storeHours';

/** Whether the store takes orders right now; re-checked every half minute so the notice appears on time. */
export function useStoreOpen(hours?: Partial<StoreHours> | null): boolean {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return isStoreOpen(hours);
}
