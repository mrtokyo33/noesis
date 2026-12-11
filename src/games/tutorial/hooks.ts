import { useEffect, useState } from 'react';
import { useNoesis } from '@/store/useNoesis';
import type { Lang } from '@/lib/i18n';

export function useLang(): Lang {
  return useNoesis((s) => s.settings.lang);
}

/** Counter that loops 0…steps−1 every `ms` while mounted (for looping demos). */
export function useTicker(ms: number, steps: number): number {
  const [k, setK] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setK((x) => (x + 1) % steps), ms);
    return () => clearInterval(id);
  }, [ms, steps]);
  return k;
}
