import { useEffect, useState } from 'react';

/** Observe the width of a container (debounced to animation frames). */
export function useWidth(ref: React.RefObject<HTMLElement | null>, fixed?: number): number {
  const [w, setW] = useState(fixed ?? 0);
  useEffect(() => {
    if (fixed) return;
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const ro = new ResizeObserver((entries) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setW(Math.floor(entries[0].contentRect.width)));
    });
    ro.observe(el);
    setW(Math.floor(el.getBoundingClientRect().width));
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, [ref, fixed]);
  return w;
}

