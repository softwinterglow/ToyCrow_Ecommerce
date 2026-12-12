import { forwardRef, useCallback, useEffect, useRef } from 'react';
import { FIGURES } from '../data/figures';

const GiantWord = forwardRef(function GiantWord(
  { word, wordIndex, pre, hidden, isPhone, visWidth, wordCenterX },
  ref
) {
  const mountRef = useRef(null);
  const measurerRef = useRef(null);
  const cacheRef = useRef(new Map());
  const prevIdxRef = useRef(wordIndex);
  const activeWordRef = useRef(word);
  const activeRowRef = useRef(null);
  const swapTimerRef = useRef(null);
  const fontsReadyRef = useRef(false);

  const limit = isPhone ? visWidth * 0.9 : 1380;
  const baseFs = isPhone ? Math.min(422, limit * 0.3) : 422;

  const measureFit = useCallback((text, limitVal, baseFontSize) => {
    const key = `${text}|${Math.round(limitVal)}|${Math.round(baseFontSize)}`;
    const cached = cacheRef.current.get(key);
    if (cached) return cached;

    const measurer = measurerRef.current;
    if (!measurer) {
      return { fontStretch: '100%', fontSize: `${baseFontSize}px` };
    }

    let lo = 62;
    let hi = 125;
    measurer.textContent = text;
    measurer.style.fontSize = `${baseFontSize}px`;

    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      measurer.style.fontStretch = `${mid}%`;
      if (measurer.offsetWidth <= limitVal) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    measurer.style.fontStretch = `${lo}%`;
    const w = measurer.offsetWidth;
    let finalFs = baseFontSize;
    if (w > 0 && w < limitVal * 0.8) {
      finalFs = baseFontSize * Math.min(1.12, limitVal / w);
    }

    const fit = {
      fontStretch: `${lo.toFixed(3)}%`,
      fontSize: `${finalFs.toFixed(2)}px`,
    };
    if (fontsReadyRef.current) {
      cacheRef.current.set(key, fit);
    }
    return fit;
  }, []);

  const createRow = useCallback((text, fit, initialOffsetPct) => {
    const row = document.createElement('div');
    row.className = 'word-row';
    row.style.fontSize = fit.fontSize;
    row.style.fontStretch = fit.fontStretch;

    for (let k = 0; k < text.length; k++) {
      const span = document.createElement('span');
      span.className = 'word-letter';
      span.textContent = text[k];
      span.style.transform = `translateY(${initialOffsetPct}%)`;
      row.appendChild(span);
    }
    return row;
  }, []);

  // Pre-measure all 8 words once fonts are ready and update active row
  useEffect(() => {
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      fontsReadyRef.current = true;
      cacheRef.current.clear();
      for (const f of FIGURES) {
        measureFit(f.series, limit, baseFs);
      }
      if (activeRowRef.current) {
        const fit = measureFit(activeWordRef.current, limit, baseFs);
        activeRowRef.current.style.fontSize = fit.fontSize;
        activeRowRef.current.style.fontStretch = fit.fontStretch;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [limit, baseFs, measureFit]);

  // Build initial word row on mount
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.innerHTML = '';
    const fit = measureFit(word, limit, baseFs);
    const row = createRow(word, fit, pre ? 110 : 0);
    mount.appendChild(row);
    activeRowRef.current = row;
    activeWordRef.current = word;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update active row fit on responsive resize
  useEffect(() => {
    if (activeRowRef.current) {
      const fit = measureFit(activeWordRef.current, limit, baseFs);
      activeRowRef.current.style.fontSize = fit.fontSize;
      activeRowRef.current.style.fontStretch = fit.fontStretch;
    }
  }, [limit, baseFs, measureFit]);

  // Intro reveal when `pre` becomes false
  useEffect(() => {
    if (pre || !activeRowRef.current) return;
    const spans = activeRowRef.current.children;
    for (let k = 0; k < spans.length; k++) {
      spans[k].style.transitionDelay = `${0.05 + k * 0.035}s`;
      spans[k].style.transform = 'translateY(0%)';
    }
  }, [pre]);

  // Word swap animation with 140ms delay after click
  useEffect(() => {
    if (word === activeWordRef.current) {
      prevIdxRef.current = wordIndex;
      return;
    }

    const dir = wordIndex >= prevIdxRef.current ? 1 : -1;
    prevIdxRef.current = wordIndex;
    activeWordRef.current = word;

    clearTimeout(swapTimerRef.current);
    swapTimerRef.current = setTimeout(() => {
      const mount = mountRef.current;
      if (!mount) return;

      const outgoingRows = Array.from(mount.children);
      for (const oldRow of outgoingRows) {
        const oldLetters = oldRow.children;
        for (let k = 0; k < oldLetters.length; k++) {
          oldLetters[k].style.transitionDelay = `${k * 0.03}s`;
          oldLetters[k].style.transform = `translateY(${-dir * 105}%)`;
        }
        setTimeout(() => {
          oldRow.remove();
        }, 900);
      }

      const fit = measureFit(word, limit, baseFs);
      const nextRow = createRow(word, fit, dir * 105);
      mount.appendChild(nextRow);
      activeRowRef.current = nextRow;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const letters = nextRow.children;
          for (let k = 0; k < letters.length; k++) {
            letters[k].style.transitionDelay = `${0.05 + k * 0.035}s`;
            letters[k].style.transform = 'translateY(0%)';
          }
        });
      });
    }, 140);

    return () => clearTimeout(swapTimerRef.current);
  }, [word, wordIndex, limit, baseFs, createRow, measureFit]);

  const placementStyle = isPhone
    ? {
        left: `${wordCenterX - visWidth / 2}px`,
        width: `${visWidth}px`,
        top: '52px',
        height: '308px',
        opacity: hidden ? 0 : 1,
      }
    : {
        left: '0px',
        right: '0px',
        paddingLeft: '40px',
        paddingRight: '40px',
        top: '52px',
        height: '308px',
        opacity: hidden ? 0 : 1,
      };

  return (
    <div
      id="word"
      ref={ref}
      aria-hidden="true"
      className="absolute flex items-center justify-center overflow-hidden pointer-events-none will-change-transform transition-opacity duration-450 z-[2]"
      style={placementStyle}
    >
      <div ref={mountRef} className="relative w-full h-full" />
      <span
        ref={measurerRef}
        className="word-row-measurer pointer-events-none invisible"
        aria-hidden="true"
      />
    </div>
  );
});

export default GiantWord;
