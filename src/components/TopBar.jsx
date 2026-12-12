import { useEffect, useMemo, useState } from 'react';

function generateQrModules() {
  const size = 25;
  const grid = Array.from({ length: size }, () => new Array(size).fill(false));

  const placeFinder = (ox, oy) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const border = x === 0 || x === 6 || y === 0 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = border || inner;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(size - 7, 0);
  placeFinder(0, size - 7);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Small alignment square at (16,16)
  for (let y = 16; y <= 20; y++) {
    for (let x = 16; x <= 20; x++) {
      const border = x === 16 || x === 20 || y === 16 || y === 20;
      const center = x === 18 && y === 18;
      grid[y][x] = border || center;
    }
  }

  // Deterministic pseudo-random data modules
  let seed = 0x517cc1b7;
  const nextBit = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return ((seed >>> 24) & 1) === 1;
  };

  const inReserved = (x, y) => {
    if (x < 8 && y < 8) return true;
    if (x >= size - 8 && y < 8) return true;
    if (x < 8 && y >= size - 8) return true;
    if (x === 6 || y === 6) return true;
    if (x >= 16 && x <= 20 && y >= 16 && y <= 20) return true;
    return false;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inReserved(x, y)) {
        grid[y][x] = nextBit();
      }
    }
  }

  const rects = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (grid[y][x]) rects.push({ x, y });
    }
  }
  return rects;
}

function formatClock() {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function TopBar({ introDone, bagCount, bagPopKey, bagRef }) {
  const [clock, setClock] = useState(() => formatClock());
  const qrRects = useMemo(() => generateQrModules(), []);

  useEffect(() => {
    const id = setInterval(() => {
      setClock(formatClock());
    }, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (bagPopKey === 0 || !bagRef.current) return;
    const el = bagRef.current;
    el.classList.remove('bag-pop');
    // Force reflow so rapid consecutive pops re-trigger cleanly
    void el.offsetWidth;
    el.classList.add('bag-pop');
  }, [bagPopKey, bagRef]);

  const uiCls = `ui ${introDone ? 'intro-done' : ''}`;

  return (
    <>
      <header
        id="top"
        className={`${uiCls} fixed top-0 left-0 right-0 z-[5] flex items-center justify-between text-white pointer-events-none`}
        style={{
          height: 'calc(var(--n) * 60)',
          padding: '0 calc(var(--n) * 30)',
        }}
      >
        {/* Left status */}
        <div
          className="flex items-center font-bold tracking-[0.02em] whitespace-nowrap"
          style={{
            fontSize: 'calc(var(--n) * 17)',
            gap: 'calc(var(--n) * 16)',
          }}
        >
          <span>{clock}</span>
          <svg
            viewBox="0 0 20 12"
            fill="none"
            aria-hidden="true"
            style={{
              width: 'calc(var(--n) * 20)',
              height: 'calc(var(--n) * 12)',
            }}
          >
            <path
              d="M2.5 11L6.5 1M8.5 11L12.5 1M14.5 11L18.5 1"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <span>COLLECTIBLES</span>
        </div>

        {/* Center brand logo */}
        <div
          className="absolute left-1/2 -translate-x-1/2 font-black italic tracking-[-0.01em] leading-none whitespace-nowrap"
          style={{ fontSize: 'calc(var(--n) * 40)' }}
        >
          FIGGO
          <span
            className="not-italic font-extrabold"
            style={{
              fontSize: '0.35em',
              position: 'relative',
              top: '-0.95em',
              marginLeft: '0.04em',
            }}
          >
            ®
          </span>
        </div>

        {/* Right battery + bag */}
        <div
          className="flex items-center pointer-events-auto"
          style={{
            gap: 'calc(var(--n) * 16)',
            fontSize: 'calc(var(--n) * 17)',
          }}
        >
          <div
            className="flex items-center font-bold tracking-[0.02em]"
            style={{ gap: 'calc(var(--n) * 8)' }}
            aria-label="Battery 100 percent"
          >
            <svg
              viewBox="0 0 32 14"
              fill="none"
              aria-hidden="true"
              style={{
                width: 'calc(var(--n) * 32)',
                height: 'calc(var(--n) * 14)',
              }}
            >
              <rect
                x="1"
                y="1"
                width="26"
                height="12"
                rx="2.5"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <rect x="3.5" y="3.5" width="21" height="7" rx="1" fill="currentColor" />
              <rect x="28.5" y="4.5" width="3" height="5" rx="1" fill="currentColor" />
            </svg>
            <span>100%</span>
          </div>

          <button
            ref={bagRef}
            type="button"
            aria-label={`Shopping bag, ${bagCount} items`}
            className="flex items-center justify-center rounded-full font-bold whitespace-nowrap transition-colors"
            style={{
              height: 'calc(var(--n) * 38)',
              border: 'calc(var(--n) * 2) solid #fff',
              padding: '0 calc(var(--n) * 30)',
              fontSize: 'calc(var(--n) * 17)',
            }}
          >
            BAG ({bagCount})
          </button>
        </div>
      </header>

      {/* QR Code */}
      <div
        id="qr"
        aria-hidden="true"
        className={`${uiCls} fixed bg-white z-[5] pointer-events-none`}
        style={{
          left: 'calc(var(--n) * 30)',
          top: 'calc(var(--n) * 68)',
          width: 'calc(var(--n) * 63)',
          height: 'calc(var(--n) * 63)',
          padding: 'calc(var(--n) * 3)',
        }}
      >
        <svg viewBox="0 0 25 25" className="w-full h-full block" shapeRendering="crispEdges">
          {qrRects.map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width="1" height="1" fill="#111" />
          ))}
        </svg>
      </div>
    </>
  );
}
