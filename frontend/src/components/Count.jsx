import { useEffect, useState } from 'react';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Count({ to }) {
  const [n, setN] = useState(() => (still() ? to : 0));
  useEffect(() => {
    const start = performance.now();
    const length = still() ? 0 : 600;
    let frame = requestAnimationFrame(function step(now) {
      const t = length ? Math.min(1, Math.max(0, now - start) / length) : 1;
      setN(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return n;
}
