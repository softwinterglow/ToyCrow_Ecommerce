import { forwardRef, useImperativeHandle, useRef } from 'react';

const FloodLayer = forwardRef(function FloodLayer(_, ref) {
  const containerRef = useRef(null);
  const seqRef = useRef(0);

  useImperativeHandle(ref, () => ({
    triggerFlood({ cx, cy, color }) {
      const container = containerRef.current;
      if (!container) return;

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const R = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
      const targetScale = (2 * R + 40) / 320;

      const id = ++seqRef.current;
      const circle = document.createElement('i');
      circle.dataset.seq = String(id);
      Object.assign(circle.style, {
        position: 'fixed',
        left: `${cx - 160}px`,
        top: `${cy - 160}px`,
        width: '320px',
        height: '320px',
        borderRadius: '50%',
        background: color,
        willChange: 'transform',
        pointerEvents: 'none',
        transform: 'scale(0)',
      });

      container.appendChild(circle);

      const anim = circle.animate(
        [{ transform: 'scale(0)' }, { transform: `scale(${targetScale})` }],
        {
          duration: reduced ? 10 : 750,
          easing: 'cubic-bezier(0.6, 0, 0.2, 1)',
          fill: 'forwards',
        }
      );

      anim.onfinish = () => {
        document.documentElement.style.setProperty('--bg', color);
        // Remove this circle (now painted onto --bg) and any older circles underneath
        const children = Array.from(container.children);
        for (const child of children) {
          if (Number(child.dataset.seq) <= id) {
            child.remove();
          }
        }
      };
    },
  }));

  return (
    <div
      id="flood"
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none"
    />
  );
});

export default FloodLayer;
