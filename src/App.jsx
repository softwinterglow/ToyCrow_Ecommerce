import { useCallback, useEffect, useRef, useState } from 'react';
import BottomBar from './components/BottomBar';
import FloodLayer from './components/FloodLayer';
import OverlayChrome from './components/OverlayChrome';
import Receipt from './components/Receipt';
import Stage from './components/Stage';
import TopBar from './components/TopBar';
import ViewToggle from './components/ViewToggle';
import { DEFAULT_FIGURE_INDEX, FAR_CROWD_URL, FIGURES } from './data/figures';
import { flyToBag } from './utils/bagFly';
import { prefetchTurntableVideo } from './utils/videoManager';

export default function App() {
  const [pre, setPre] = useState(true);
  const [introDone, setIntroDone] = useState(false);
  const [mode, setMode] = useState('figures');
  const [activeIdx, setActiveIdx] = useState(DEFAULT_FIGURE_INDEX);
  const [wordState, setWordState] = useState({
    text: FIGURES[DEFAULT_FIGURE_INDEX].series,
    idx: DEFAULT_FIGURE_INDEX,
  });
  const [openId, setOpenId] = useState(null);
  const [lastOpenFig, setLastOpenFig] = useState(FIGURES[DEFAULT_FIGURE_INDEX]);
  const [spinReady, setSpinReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [bagCount, setBagCount] = useState(0);
  const [bagPopKey, setBagPopKey] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }));

  const floodRef = useRef(null);
  const stageRef = useRef(null);
  const pillRef = useRef(null);
  const bagRef = useRef(null);
  const leaveTimerRef = useRef(null);
  const prefetchTimerRef = useRef(null);
  const prefetchIdleRef = useRef(null);
  const didDragRef = useRef(false);

  const isPhone = viewport.w <= 760;
  const activeFigure = FIGURES[activeIdx];
  const openFigureObj = openId ? FIGURES.find((f) => f.id === openId) || null : null;

  // Viewport resize listener
  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Body class flags
  useEffect(() => {
    document.body.classList.toggle('pre', pre);
  }, [pre]);

  useEffect(() => {
    document.body.classList.toggle('focus', openId !== null);
    if (openId !== null) {
      document.body.classList.remove('hovering');
    }
  }, [openId]);

  // Intro: preload all 9 images then reveal crowd + word + UI
  useEffect(() => {
    let cancelled = false;
    const urls = [FAR_CROWD_URL, ...FIGURES.map((f) => f.url)];

    const preloadOne = (url) =>
      new Promise((resolve) => {
        const img = new Image();
        img.src = url;
        if (typeof img.decode === 'function') {
          img.decode().then(resolve).catch(resolve);
        } else {
          img.onload = resolve;
          img.onerror = resolve;
        }
      });

    const safetyTimeout = new Promise((resolve) => setTimeout(resolve, 3500));

    let doneTimer;
    Promise.race([Promise.all(urls.map(preloadOne)), safetyTimeout]).then(() => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        if (cancelled) return;
        setPre(false);
        doneTimer = setTimeout(() => {
          if (!cancelled) setIntroDone(true);
        }, 1400);
      });
    });

    return () => {
      cancelled = true;
      if (doneTimer) clearTimeout(doneTimer);
    };
  }, []);

  // Track VIEW cursor pill at 120fps without React re-renders
  useEffect(() => {
    const onPointerMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (pillRef.current) {
        pillRef.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  const cancelPendingPrefetch = useCallback(() => {
    clearTimeout(prefetchTimerRef.current);
    if (prefetchIdleRef.current !== null) {
      if (typeof cancelIdleCallback === 'function') {
        cancelIdleCallback(prefetchIdleRef.current);
      } else {
        clearTimeout(prefetchIdleRef.current);
      }
      prefetchIdleRef.current = null;
    }
  }, []);

  const handleHoverFigure = useCallback(
    (idx) => {
      clearTimeout(leaveTimerRef.current);
      document.body.classList.add('hovering');
      setActiveIdx(idx);

      cancelPendingPrefetch();
      const videoGroup = FIGURES[idx].video;
      prefetchTimerRef.current = setTimeout(() => {
        if (typeof requestIdleCallback === 'function') {
          prefetchIdleRef.current = requestIdleCallback(() => {
            prefetchTurntableVideo(videoGroup);
          });
        } else {
          prefetchIdleRef.current = setTimeout(() => {
            prefetchTurntableVideo(videoGroup);
          }, 0);
        }
      }, 850);
    },
    [cancelPendingPrefetch]
  );

  const handleLeaveFigure = useCallback(() => {
    cancelPendingPrefetch();
    clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = setTimeout(() => {
      document.body.classList.remove('hovering');
    }, 60);
  }, [cancelPendingPrefetch]);

  const openFigure = useCallback(
    (fig, figEl = null) => {
      clearTimeout(leaveTimerRef.current);
      cancelPendingPrefetch();
      document.body.classList.remove('hovering');

      setActiveIdx(fig.idx);
      setSpinReady(false);
      setDragging(false);

      let origin = null;
      if (figEl) {
        const rect = figEl.getBoundingClientRect();
        origin = {
          cx: rect.left + rect.width * 0.5,
          cy: rect.top + rect.height * 0.45,
        };
      } else if (stageRef.current) {
        origin = stageRef.current.getFigureCrowdViewportCenter(fig);
      }

      if (origin && floodRef.current) {
        floodRef.current.triggerFlood({
          cx: origin.cx,
          cy: origin.cy,
          color: fig.color,
        });
      }

      if (mode === 'sets') {
        setMode('figures');
      }

      setOpenId(fig.id);
      setLastOpenFig(fig);
      setWordState({ text: fig.series, idx: fig.idx });
    },
    [mode, cancelPendingPrefetch]
  );

  const closeFigure = useCallback(() => {
    setOpenId(null);
    setSpinReady(false);
    setDragging(false);
  }, []);

  const handleChangeMode = useCallback((nextMode) => {
    if (nextMode === 'sets') {
      setOpenId(null);
      setSpinReady(false);
      setDragging(false);
    }
    setMode(nextMode);
  }, []);

  const handleStep = useCallback(
    (delta) => {
      const nextIdx = (activeIdx + delta + FIGURES.length) % FIGURES.length;
      const nextFig = FIGURES[nextIdx];
      if (openId !== null) {
        openFigure(nextFig, null);
      } else {
        setActiveIdx(nextIdx);
      }
    },
    [activeIdx, openId, openFigure]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && openId !== null) {
        e.preventDefault();
        closeFigure();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStep(-1);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStep(1);
        return;
      }
      if (e.key === 'Enter' && openId === null) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'BUTTON' || document.activeElement?.classList.contains('hit')) {
          return;
        }
        e.preventDefault();
        openFigure(FIGURES[activeIdx], null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openId, activeIdx, closeFigure, handleStep, openFigure]);

  // Click anywhere outside figure, receipt, and UI closes inspection
  useEffect(() => {
    if (openId === null) return;
    const onDocClick = (e) => {
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }
      if (
        e.target.closest('.fig.open, #rc, #top, #bar, #toggle, #qr, #x')
      ) {
        return;
      }
      closeFigure();
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [openId, closeFigure]);

  const incrementBag = useCallback((count = 1) => {
    setBagCount((c) => c + count);
    setBagPopKey((k) => k + 1);
  }, []);

  const handleAddItem = useCallback(
    (fig, item, sourceEl) => {
      flyToBag({
        sourceEl,
        bagEl: bagRef.current,
        figure: fig,
        item,
        onArrive: () => incrementBag(1),
      });
    },
    [incrementBag]
  );

  const handleShopThis = useCallback(
    (fig, sourceEl) => {
      flyToBag({
        sourceEl,
        bagEl: bagRef.current,
        figure: fig,
        item: fig.items[0],
        onArrive: () => incrementBag(1),
      });
    },
    [incrementBag]
  );

  const handleAddDrop = useCallback(
    (fig, sourceEl) => {
      fig.items.forEach((item, idx) => {
        setTimeout(() => {
          flyToBag({
            sourceEl,
            bagEl: bagRef.current,
            figure: fig,
            item,
            onArrive: () => incrementBag(1),
          });
        }, idx * 90);
      });
    },
    [incrementBag]
  );

  const handleFirstFrame = useCallback(() => {
    setSpinReady(true);
  }, []);

  const handleDidDrag = useCallback(() => {
    didDragRef.current = true;
    setTimeout(() => {
      didDragRef.current = false;
    }, 80);
  }, []);

  const getFigureRect = useCallback((id) => stageRef.current?.getFigureRect(id), []);

  return (
    <>
      <FloodLayer ref={floodRef} />

      <Stage
        ref={stageRef}
        pre={pre}
        introDone={introDone}
        mode={mode}
        activeIdx={activeIdx}
        wordText={wordState.text}
        wordIdx={wordState.idx}
        openId={openId}
        spinReady={spinReady}
        dragging={dragging}
        viewport={viewport}
        onHoverFigure={handleHoverFigure}
        onLeaveFigure={handleLeaveFigure}
        onOpenFigure={openFigure}
        onFirstFrame={handleFirstFrame}
        onDraggingChange={setDragging}
        onDidDrag={handleDidDrag}
        onSwipeStep={handleStep}
      />

      <TopBar
        introDone={introDone}
        bagCount={bagCount}
        bagPopKey={bagPopKey}
        bagRef={bagRef}
      />

      <ViewToggle
        introDone={introDone}
        mode={mode}
        onChangeMode={handleChangeMode}
      />

      <BottomBar
        introDone={introDone}
        figure={activeFigure}
        isPhone={isPhone}
        onOpenActive={() => openFigure(activeFigure, null)}
        onAddItem={handleAddItem}
        onShopThis={handleShopThis}
      />

      <Receipt
        figure={openFigureObj || lastOpenFig}
        open={openId !== null}
        onAddDrop={handleAddDrop}
      />

      <OverlayChrome
        pillRef={pillRef}
        openFigure={openFigureObj}
        dragging={dragging}
        getFigureRect={getFigureRect}
        viewport={viewport}
        onClose={closeFigure}
      />
    </>
  );
}
