import { useEffect, useState } from 'react';
import { getUiScaleN } from '../utils/bagFly';

export default function OverlayChrome({
  pillRef,
  openFigure,
  dragging,
  getFigureRect,
  viewport,
  onClose,
}) {
  const [hintPos, setHintPos] = useState(null);

  useEffect(() => {
    if (!openFigure) {
      setHintPos(null);
      return;
    }

    const updateHintPos = () => {
      const rect = getFigureRect?.(openFigure.id);
      if (!rect) return;
      const n = getUiScaleN();
      const gap = 12 * n;
      const pillHalfW = 115 * n;
      const pillH = 40 * n;

      const rawX = rect.left + rect.width / 2;
      const rawY = rect.bottom + gap;

      const clampedX = Math.max(
        16 + pillHalfW,
        Math.min(viewport.w - 16 - pillHalfW, rawX)
      );
      const clampedY = Math.max(16, Math.min(viewport.h - 16 - pillH, rawY));

      setHintPos({ left: clampedX, top: clampedY });
    };

    updateHintPos();
    // Re-measure right after any SETS->FIGURES transition if needed
    const t1 = setTimeout(updateHintPos, 50);
    const t2 = setTimeout(updateHintPos, 480);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [openFigure, getFigureRect, viewport]);

  const isOpen = Boolean(openFigure);

  return (
    <>
      {/* Custom VIEW cursor */}
      <div id="pill" ref={pillRef} aria-hidden="true">
        VIEW
      </div>

      {/* Close button */}
      <button
        id="x"
        type="button"
        aria-label="Close figure inspection"
        onClick={onClose}
        className={isOpen ? 'open cursor-pointer' : ''}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{
            width: 'calc(var(--n) * 20)',
            height: 'calc(var(--n) * 20)',
          }}
        >
          <path
            d="M6 6l12 12M18 6L6 18"
            stroke="#111"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {/* Drag to rotate 360° hint */}
      <div
        id="drag-hint"
        aria-hidden="true"
        className={[isOpen ? 'visible' : '', dragging ? 'dragging' : '']
          .filter(Boolean)
          .join(' ')}
        style={
          hintPos
            ? {
                left: `${hintPos.left.toFixed(1)}px`,
                top: `${hintPos.top.toFixed(1)}px`,
              }
            : { left: '50%', top: '75%' }
        }
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{
            width: 'calc(var(--n) * 22)',
            height: 'calc(var(--n) * 22)',
          }}
        >
          <path
            d="M3 12a9 4 0 0 0 18 0M21 12l-3-2M21 12l-2 3"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>DRAG TO ROTATE · 360°</span>
      </div>
    </>
  );
}
