import { useEffect, useState } from 'react';

/**
 * Animates a continuous [0, period) phase for electric charge-flow markers.
 */
export function useChargeFlowPhase({ active, speed = 120, period = 1000 }) {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!active) return undefined;
    let frameId;
    let last = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setPhase((prev) => (prev + speed * dt) % period);
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [active, speed, period]);

  return phase;
}
