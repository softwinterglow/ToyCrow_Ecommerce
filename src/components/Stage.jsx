import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { FAR_CROWD_URL, FIGURES, SETS_JITTER } from '../data/figures';
import GiantWord from './GiantWord';
import TurntableCanvas from './TurntableCanvas';

function getSetsCell(idx, f, isPhone) {
  const cols = isPhone ? 2 : 4;
  const rows = isPhone ? 4 : 2;
  const areaW = isPhone ? 880 : 1360;
  const areaH = isPhone ? 1100 : 640;
  const areaX = (1600 - areaW) / 2;
  const areaY = isPhone ? -60 : 150;
  const cellW = areaW / cols;
  const cellH = areaH / rows;
  const col = idx % cols;
  const row = Math.floor(idx / cols);
  const cellLeft = areaX + col * cellW;
  const cellTop = areaY + row * cellH;
  const j = isPhone ? { x: 0, y: 0 } : SETS_JITTER[idx];
  const s = Math.min((cellH * 0.66) / f.h, (cellW * 0.7) / f.w);
  const targetCx = cellLeft + cellW / 2 + j.x;
  const targetBaselineY = cellTop + cellH * 0.82 + j.y;
  const tx = targetCx - (f.x + f.w / 2);
  const ty = targetBaselineY - (f.y + f.h / 2 + (f.h * s) / 2);

  return { tx, ty, s, targetCx, targetBaselineY };
}

const Stage = forwardRef(function Stage(
  {
    pre,
    introDone,
    mode,
    activeIdx,
    wordText,
    wordIdx,
    openId,
    spinReady,
    dragging,
    viewport,
    onHoverFigure,
    onLeaveFigure,
    onOpenFigure,
    onFirstFrame,
    onDraggingChange,
    onDidDrag,
    onSwipeStep,
  },
  ref
) {
  const figRefs = useRef({});
  const farRef = useRef(null);
  const wordRef = useRef(null);
  const turntableRef = useRef(null);
  const swipeRef = useRef(null);

  const isPhone = viewport.w <= 760;

  const stageGeometry = useMemo(() => {
    const { w, h } = viewport;
    if (!isPhone) {
      const u = Math.min(w / 1600, h / 900) * 0.995;
      return {
        u,
        visWidth: w / u,
        wordCenterX: 800,
        transform: `translate(${(-800 * u).toFixed(2)}px, ${(-450 * u).toFixed(2)}px) scale(${u.toFixed(6)})`,
      };
    }

    const u = Math.min(w / 720, Math.max(120, h - 250) / 520);
    const activeFig = FIGURES[activeIdx] || FIGURES[1];
    const rawCx = activeFig.x + activeFig.w / 2;
    const cx = mode === 'sets' ? 800 : Math.max(440, Math.min(1160, rawCx));
    const cy = mode === 'sets' ? 535 : 470;
    return {
      u,
      visWidth: w / u,
      wordCenterX: cx,
      transform: `translate(${(-cx * u).toFixed(2)}px, ${(-cy * u + 20).toFixed(2)}px) scale(${u.toFixed(6)})`,
    };
  }, [viewport, isPhone, activeIdx, mode]);

  useImperativeHandle(ref, () => ({
    getFigureRect(id) {
      const el = figRefs.current[id];
      return el ? el.getBoundingClientRect() : null;
    },
    getFigureCrowdViewportCenter(f) {
      const { u, wordCenterX } = stageGeometry;
      const cxStage = isPhone ? wordCenterX : 800;
      const cyStage = isPhone ? 470 : 450;
      const nudgeY = isPhone ? 20 : 0;
      return {
        cx: viewport.w / 2 + (f.x + f.w * 0.5 - cxStage) * u,
        cy: viewport.h / 2 + nudgeY + (f.y + f.h * 0.45 - cyStage) * u,
      };
    },
  }));

  // Camera drift (parallax) rAF loop
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let rafId = 0;

    const onPointerMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      target.x = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      target.y = e.clientY / Math.max(1, window.innerHeight) - 0.5;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const tick = () => {
      if (mode === 'sets') {
        for (const f of FIGURES) {
          const el = figRefs.current[f.id];
          if (el && el.style.translate !== '0px 0px') {
            el.style.translate = '0px 0px';
          }
        }
        if (farRef.current && farRef.current.style.translate !== '0px 0px') {
          farRef.current.style.translate = '0px 0px';
        }
        if (wordRef.current && wordRef.current.style.translate !== '0px 0px') {
          wordRef.current.style.translate = '0px 0px';
        }
      } else if (!pre && openId === null) {
        current.x += (target.x - current.x) * 0.07;
        current.y += (target.y - current.y) * 0.07;

        for (const f of FIGURES) {
          const el = figRefs.current[f.id];
          if (!el) continue;
          const d = (f.bottom - 430) / 400 + 0.6;
          el.style.translate = `${(-current.x * 70 * d).toFixed(2)}px ${(-current.y * 14 * d).toFixed(2)}px`;
        }
        if (farRef.current) {
          farRef.current.style.translate = `${(-current.x * 18).toFixed(2)}px ${(-current.y * 4).toFixed(2)}px`;
        }
        if (wordRef.current) {
          wordRef.current.style.translate = `${(-current.x * 26).toFixed(2)}px ${(-current.y * 6).toFixed(2)}px`;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [mode, pre, openId]);

  // Mobile swipe navigation (when not dragging turntable)
  useEffect(() => {
    if (!isPhone) return;

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      if (openId && e.target.closest('.fig.open')) return;
      if (e.target.closest('#rc, #bar, #top, #toggle')) return;
      swipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const onTouchEnd = (e) => {
      if (!swipeRef.current || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - swipeRef.current.x;
      const dy = e.changedTouches[0].clientY - swipeRef.current.y;
      swipeRef.current = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        onSwipeStep(dx < 0 ? 1 : -1);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [isPhone, openId, onSwipeStep]);

  const setsCells = useMemo(
    () => FIGURES.map((f, idx) => getSetsCell(idx, f, isPhone)),
    [isPhone]
  );

  return (
    <main
      id="stage"
      style={{ transform: stageGeometry.transform }}
      aria-label="FIGGO figure showcase"
    >
      {/* Far crowd layer */}
      <div
        id="far"
        ref={farRef}
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none will-change-transform transition-opacity duration-500 z-[3]"
        style={{
          backgroundImage: `url("${FAR_CROWD_URL}")`,
          backgroundSize: '1600px 900px',
          backgroundRepeat: 'no-repeat',
          opacity: openId !== null || mode === 'sets' ? 0 : 1,
        }}
      />

      {/* Giant series word */}
      <GiantWord
        ref={wordRef}
        word={wordText}
        wordIndex={wordIdx}
        pre={pre}
        hidden={mode === 'sets'}
        isPhone={isPhone}
        visWidth={stageGeometry.visWidth}
        wordCenterX={stageGeometry.wordCenterX}
      />

      {/* Main 8 vinyl figures */}
      {FIGURES.map((f, idx) => {
        const isOpen = openId === f.id;
        const isGhosted = openId !== null && !isOpen;
        const cell = setsCells[idx];

        let transform;
        if (!pre) {
          transform =
            mode === 'sets'
              ? `translate(${cell.tx.toFixed(2)}px, ${cell.ty.toFixed(2)}px) scale(${cell.s.toFixed(4)})`
              : undefined;
        }

        const introDelay =
          !pre && !introDone
            ? `${(0.15 + Math.abs(f.x + f.w / 2 - 800) / 1600).toFixed(3)}s`
            : undefined;

        const cls = [
          'fig',
          introDone ? 'intro-done' : '',
          isGhosted ? 'ghosted' : '',
          isOpen ? 'open' : '',
          isOpen && dragging ? 'dragging' : '',
          isOpen && spinReady ? 'spin' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <div
            key={f.id}
            ref={(el) => {
              figRefs.current[f.id] = el;
            }}
            role="img"
            aria-label={`${f.name} vinyl figure`}
            className={cls}
            style={{
              left: `${f.x}px`,
              top: `${f.y}px`,
              width: `${f.w}px`,
              height: `${f.h}px`,
              zIndex: 10 + Math.round(f.bottom),
              transform,
              transitionDelay: introDelay,
            }}
            onPointerDown={(e) => {
              if (isOpen) turntableRef.current?.handlePointerDown(e);
            }}
            onPointerMove={(e) => {
              if (isOpen) turntableRef.current?.handlePointerMove(e);
            }}
            onPointerUp={(e) => {
              if (isOpen) turntableRef.current?.handlePointerUp(e);
            }}
            onPointerCancel={(e) => {
              if (isOpen) turntableRef.current?.handlePointerUp(e);
            }}
          >
            <div className="b relative w-full h-full">
              <div
                className="im absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: `url("${f.url}")`,
                  backgroundSize: '1600px 900px',
                  backgroundPosition: `${-f.x}px ${-f.y}px`,
                  backgroundRepeat: 'no-repeat',
                }}
              />
              {isOpen && (
                <TurntableCanvas
                  key={f.id}
                  ref={turntableRef}
                  figure={f}
                  onFirstFrame={onFirstFrame}
                  onDraggingChange={onDraggingChange}
                  onDidDrag={onDidDrag}
                />
              )}
            </div>

            <div
              className="hit"
              role="button"
              tabIndex={isGhosted ? -1 : 0}
              aria-label={`Inspect ${f.name} vinyl figure`}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse' && !openId) {
                  onHoverFigure(f.idx);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse' && !openId) {
                  onLeaveFigure();
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (!openId) {
                  onOpenFigure(f, figRefs.current[f.id]);
                }
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !openId) {
                  e.preventDefault();
                  onOpenFigure(f, figRefs.current[f.id]);
                }
              }}
            />
          </div>
        );
      })}

      {/* SETS grid labels */}
      {FIGURES.map((f, idx) => {
        const cell = setsCells[idx];
        const showLabels = mode === 'sets' && !openId;
        return (
          <div
            key={`lbl-${f.id}`}
            aria-hidden="true"
            className="absolute pointer-events-none font-bold text-white whitespace-nowrap z-[800] tracking-[0.03em]"
            style={{
              left: `${cell.targetCx.toFixed(1)}px`,
              top: `${(cell.targetBaselineY + 14).toFixed(1)}px`,
              transform: 'translateX(-50%)',
              fontSize: '20px',
              opacity: showLabels ? 1 : 0,
              transitionProperty: 'opacity',
              transitionDuration: '0.45s',
              transitionTimingFunction: 'ease',
              transitionDelay: showLabels ? '0.35s' : '0s',
            }}
          >
            {`${f.num}. ${f.series} · $${f.items[0].price}`}
          </div>
        );
      })}
    </main>
  );
});

export default Stage;
