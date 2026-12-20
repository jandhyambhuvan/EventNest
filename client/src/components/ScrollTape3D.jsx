import { useEffect, useRef, useState } from 'react';

const ITEMS_PRIMARY = [
  'SMART EVENT REGISTRATION',
  'SHARED QR VERIFICATION',
  'TEAM SIZE CONSTRAINTS',
  'REMAINING SLOT TRACKING',
  'VISUAL ANALYTICS',
  'DIGITAL CERTIFICATES',
  'CUSTOM REMINDERS'
];

const ITEMS_SECONDARY = [
  'DEPARTMENT EVENTS',
  'CLUB WORKSHOPS',
  'INSTANT CANCELLATION',
  'LEADERBOARDS',
  'CREDIT POINTS',
  'DARK & BRIGHT MODES'
];

export default function ScrollTape3D() {
  const wrapRef = useRef(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = null;
    const update = () => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh - rect.top) / (vh + rect.height);
      setProgress(Math.max(0, Math.min(1, raw)));
    };
    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const shiftA = -progress * 38;
  const shiftB = -24 + progress * 38;
  const tiltX = 14 - progress * 10;
  const tiltZ = -3 + progress * 2;

  return (
    <section className="tape-3d-stage" ref={wrapRef} aria-hidden="true">
      <div
        className="tape-3d-plane"
        style={{
          transform: `perspective(1100px) rotateX(${tiltX}deg) rotateZ(${tiltZ}deg)`
        }}
      >
        <div className="tape-3d-ribbon tape-primary">
          <div className="tape-3d-track" style={{ transform: `translate3d(${shiftA}%, 0, 0)` }}>
            {[...ITEMS_PRIMARY, ...ITEMS_PRIMARY, ...ITEMS_PRIMARY].map((label, i) => (
              <span key={i} className="tape-chip">
                <i className="tape-dot" />
                {label}
              </span>
            ))}
          </div>
        </div>
        <div className="tape-3d-ribbon tape-secondary">
          <div className="tape-3d-track" style={{ transform: `translate3d(${shiftB}%, 0, 0)` }}>
            {[...ITEMS_SECONDARY, ...ITEMS_SECONDARY, ...ITEMS_SECONDARY].map((label, i) => (
              <span key={i} className="tape-chip">
                <i className="tape-star">✦</i>
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
