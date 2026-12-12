import { getItemThumbStyle } from './thumbStyle';

/**
 * Computes current numeric UI scale --n matching clamp(0.62, min(w/1600, h/900), 1.25).
 */
export function getUiScaleN() {
  const raw = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
  return Math.max(0.62, Math.min(1.25, raw));
}

/**
 * Animates a 60px circular copy of the item thumbnail in a 0.8s arc toward the BAG pill,
 * rising 60px at 60% progress and shrinking to scale 0.15 at 40% opacity.
 */
export function flyToBag({ sourceEl, bagEl, figure, item, onArrive }) {
  if (!bagEl) {
    onArrive?.();
    return;
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !sourceEl) {
    onArrive?.();
    return;
  }

  const n = getUiScaleN();
  const size = 60 * n;
  const srcRect = sourceEl.getBoundingClientRect();
  const bagRect = bagEl.getBoundingClientRect();

  const startX = srcRect.left + srcRect.width / 2 - size / 2;
  const startY = srcRect.top + srcRect.height / 2 - size / 2;
  const endX = bagRect.left + bagRect.width / 2 - size / 2;
  const endY = bagRect.top + bagRect.height / 2 - size / 2;

  const dx = endX - startX;
  const dy = endY - startY;

  const flyer = document.createElement('div');
  const bg = getItemThumbStyle(figure, item, 60, n);

  Object.assign(flyer.style, {
    position: 'fixed',
    left: `${startX}px`,
    top: `${startY}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '50%',
    zIndex: '60',
    pointerEvents: 'none',
    boxShadow: '0 6px 18px rgba(0,0,0,0.22)',
    willChange: 'transform, opacity',
    ...bg,
  });

  document.body.appendChild(flyer);

  const anim = flyer.animate(
    [
      { transform: 'translate(0px, 0px) scale(1)', opacity: 1, offset: 0 },
      {
        transform: `translate(${dx * 0.6}px, ${dy * 0.6 - 60 * n}px) scale(0.75)`,
        opacity: 0.9,
        offset: 0.6,
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(0.15)`,
        opacity: 0.4,
        offset: 1,
      },
    ],
    {
      duration: 800,
      easing: 'cubic-bezier(0.5, 0, 0.3, 1)',
      fill: 'forwards',
    }
  );

  let completed = false;
  const finish = () => {
    if (completed) return;
    completed = true;
    flyer.remove();
    onArrive?.();
  };

  anim.onfinish = finish;
  anim.oncancel = finish;
}
