import { useEffect, useRef, useState } from 'react';
import { getItemThumbStyle } from '../utils/thumbStyle';

export default function BottomBar({
  introDone,
  figure,
  isPhone,
  onOpenActive,
  onAddItem,
  onShopThis,
}) {
  const nameMountRef = useRef(null);
  const currentIdxRef = useRef(figure.idx);
  const currentNameRef = useRef(figure.name);
  const activeNameSpanRef = useRef(null);

  const [displayFig, setDisplayFig] = useState(figure);
  const [chipPhase, setChipPhase] = useState('idle'); // 'idle' | 'out' | 'in'
  const swapTimerRef = useRef(null);
  const idleTimerRef = useRef(null);
  const thumbRefs = useRef([]);
  const shopCircleRef = useRef(null);

  // Rolling name mask animation
  useEffect(() => {
    const mount = nameMountRef.current;
    if (!mount) return;
    if (mount.children.length === 0) {
      const span = document.createElement('div');
      span.className =
        'absolute left-0 bottom-0 font-black italic whitespace-nowrap leading-[0.95]';
      span.style.fontSize = 'calc(var(--n) * 92)';
      span.style.transform = 'translateY(0%)';
      span.style.transition = 'transform 0.6s cubic-bezier(0.7, 0, 0.2, 1)';
      span.textContent = figure.name;
      mount.appendChild(span);
      activeNameSpanRef.current = span;
      currentIdxRef.current = figure.idx;
      currentNameRef.current = figure.name;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (figure.name === currentNameRef.current) {
      currentIdxRef.current = figure.idx;
      return;
    }

    const mount = nameMountRef.current;
    if (!mount) return;

    const dir = figure.idx >= currentIdxRef.current ? 1 : -1;
    currentIdxRef.current = figure.idx;
    currentNameRef.current = figure.name;

    const outgoing = Array.from(mount.children);
    for (const oldEl of outgoing) {
      oldEl.style.transform = `translateY(${-dir * 110}%)`;
      setTimeout(() => oldEl.remove(), 650);
    }

    const nextEl = document.createElement('div');
    nextEl.className =
      'absolute left-0 bottom-0 font-black italic whitespace-nowrap leading-[0.95]';
    nextEl.style.fontSize = 'calc(var(--n) * 92)';
    nextEl.style.transform = `translateY(${dir * 110}%)`;
    nextEl.style.transition = 'transform 0.6s cubic-bezier(0.7, 0, 0.2, 1)';
    nextEl.textContent = figure.name;
    mount.appendChild(nextEl);
    activeNameSpanRef.current = nextEl;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        nextEl.style.transform = 'translateY(0%)';
      });
    });
  }, [figure]);

  // Chips drop, swap after 180ms, and staggered rise
  useEffect(() => {
    if (figure.id === displayFig.id) return;

    clearTimeout(swapTimerRef.current);
    clearTimeout(idleTimerRef.current);
    setChipPhase('out');

    swapTimerRef.current = setTimeout(() => {
      setDisplayFig(figure);
      requestAnimationFrame(() => {
        setChipPhase('in');
        idleTimerRef.current = setTimeout(() => {
          setChipPhase('idle');
        }, 650);
      });
    }, 180);

    return () => {
      clearTimeout(swapTimerRef.current);
      clearTimeout(idleTimerRef.current);
    };
  }, [figure, displayFig.id]);

  const uiCls = `ui ${introDone ? 'intro-done' : ''}`;

  return (
    <footer
      id="bar"
      className={`${uiCls} fixed bottom-0 left-0 right-0 z-[5] pointer-events-none flex ${
        isPhone ? 'flex-col justify-end gap-1.5' : 'items-end justify-between'
      }`}
      style={
        isPhone
          ? {
              padding: '0 10px 10px',
            }
          : {
              height: 'calc(var(--n) * 170)',
              padding: '0 calc(var(--n) * 30) calc(var(--n) * 28)',
            }
      }
    >
      {/* Top row on phone combines Index + SHOP THIS; on desktop Index is left */}
      <div
        className={
          isPhone ? 'w-full flex items-end justify-between pointer-events-none' : 'contents'
        }
      >
        {/* Index + rolling figure name */}
        <div
          className="pointer-events-auto flex flex-col justify-end"
          style={{
            width: isPhone ? 'auto' : 'calc(var(--n) * 330)',
          }}
        >
          <div
            className="flex items-center"
            style={{
              gap: 'calc(var(--n) * 12)',
              marginBottom: isPhone ? '2px' : 'calc(var(--n) * 4)',
            }}
          >
            <span
              className="font-bold tracking-[0.04em]"
              style={{ fontSize: 'calc(var(--n) * 19)' }}
            >
              {figure.num} / 08
            </span>

            <button
              type="button"
              onClick={onOpenActive}
              aria-label={`Open ${figure.name} details`}
              className="rounded-full flex items-center justify-center cursor-pointer text-white transition-colors duration-200 hover:bg-white hover:text-[#111]"
              style={{
                width: 'calc(var(--n) * 32)',
                height: 'calc(var(--n) * 32)',
                border: 'calc(var(--n) * 1.5) solid #fff',
                fontSize: 'calc(var(--n) * 14)',
                fontWeight: 800,
                letterSpacing: '0.06em',
              }}
            >
              ···
            </button>
          </div>

          <div
            ref={nameMountRef}
            aria-live="polite"
            className="relative overflow-hidden"
            style={{
              height: isPhone ? 'calc(var(--n) * 76)' : 'calc(var(--n) * 86)',
              minWidth: isPhone ? 'calc(var(--n) * 200)' : undefined,
            }}
          />
        </div>

        {/* Center Chips (rendered here on desktop, below row on phone) */}
        {!isPhone && (
          <div
            className="pointer-events-auto flex items-center justify-center"
            style={{ gap: 'calc(var(--n) * 22)' }}
          >
            {displayFig.items.map((item, idx) => (
              <ChipButton
                key={`${displayFig.id}-${item.name}`}
                figure={displayFig}
                item={item}
                idx={idx}
                phase={chipPhase}
                thumbRef={(el) => {
                  thumbRefs.current[idx] = el;
                }}
                onClick={() => onAddItem(displayFig, item, thumbRefs.current[idx])}
              />
            ))}
          </div>
        )}

        {/* Right: SHOP THIS */}
        <button
          type="button"
          onClick={() => onShopThis(figure, shopCircleRef.current)}
          aria-label={`Shop ${figure.name} figure`}
          className="group pointer-events-auto flex items-center cursor-pointer text-white"
          style={{ gap: isPhone ? '8px' : 'calc(var(--n) * 16)' }}
        >
          <span
            className="font-black italic whitespace-nowrap leading-none"
            style={{ fontSize: isPhone ? 'calc(var(--n) * 44)' : 'calc(var(--n) * 50)' }}
          >
            SHOP THIS
          </span>

          <span
            ref={shopCircleRef}
            className="rounded-full bg-[#111] flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.06]"
            style={{
              width: isPhone ? 'calc(var(--n) * 70)' : 'calc(var(--n) * 86)',
              height: isPhone ? 'calc(var(--n) * 70)' : 'calc(var(--n) * 86)',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="transition-transform duration-300 group-hover:rotate-90"
              style={{
                width: isPhone ? 'calc(var(--n) * 24)' : 'calc(var(--n) * 30)',
                height: isPhone ? 'calc(var(--n) * 24)' : 'calc(var(--n) * 30)',
              }}
            >
              <path
                d="M12 4v16M4 12h16"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </button>
      </div>

      {/* Phone Chips row */}
      {isPhone && (
        <div
          className="pointer-events-auto flex items-center justify-between w-full"
          style={{ gap: '6px' }}
        >
          {displayFig.items.map((item, idx) => (
            <ChipButton
              key={`${displayFig.id}-${item.name}`}
              figure={displayFig}
              item={item}
              idx={idx}
              phase={chipPhase}
              compact
              thumbRef={(el) => {
                thumbRefs.current[idx] = el;
              }}
              onClick={() => onAddItem(displayFig, item, thumbRefs.current[idx])}
            />
          ))}
        </div>
      )}
    </footer>
  );
}

function ChipButton({ figure, item, idx, phase, compact = false, thumbRef, onClick }) {
  const [hovered, setHovered] = useState(false);
  const thumbSize = compact ? 52 : 66;
  const thumbBg = getItemThumbStyle(figure, item, thumbSize);

  let transform = hovered ? 'translateY(calc(var(--n) * -4))' : 'translateY(0px)';
  let opacity = 1;
  let transitionDuration = '0.25s, 0.25s';
  let transitionTimingFunction = 'cubic-bezier(0.3, 1.4, 0.5, 1), ease';
  let transitionDelay = '0s';

  if (phase === 'out') {
    transform = 'translateY(calc(var(--n) * 130))';
    opacity = 0;
    transitionDuration = '0.18s, 0.18s';
    transitionTimingFunction = 'ease-in, ease-in';
    transitionDelay = '0s';
  } else if (phase === 'in') {
    transform = 'translateY(0px)';
    opacity = 1;
    transitionDuration = '0.55s, 0.3s';
    transitionTimingFunction = 'cubic-bezier(0.3, 1.4, 0.5, 1), ease';
    transitionDelay = `${idx * 0.05}s`;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={`Add ${item.name} $${item.price} to bag`}
      className={`bg-white rounded-full flex items-center text-left cursor-pointer ${
        compact ? 'flex-1 min-w-0' : 'shrink-0'
      }`}
      style={{
        width: compact ? undefined : 'calc(var(--n) * 250)',
        height: compact ? 'calc(var(--n) * 62)' : 'calc(var(--n) * 78)',
        padding: compact ? 'calc(var(--n) * 5)' : 'calc(var(--n) * 6)',
        paddingRight: compact ? 'calc(var(--n) * 10)' : 'calc(var(--n) * 14)',
        gap: compact ? 'calc(var(--n) * 8)' : 'calc(var(--n) * 12)',
        boxShadow: '0 4px 18px #0001',
        transform,
        opacity,
        transitionProperty: 'transform, opacity',
        transitionDuration,
        transitionTimingFunction,
        transitionDelay,
      }}
    >
      <span
        ref={thumbRef}
        className="rounded-full shrink-0 block"
        style={{
          width: `calc(var(--n) * ${thumbSize})`,
          height: `calc(var(--n) * ${thumbSize})`,
          ...thumbBg,
        }}
      />
      <span className="flex flex-col justify-center min-w-0">
        <span
          className="font-extrabold text-[#111] leading-[1.05] truncate"
          style={{ fontSize: compact ? 'calc(var(--n) * 18)' : 'calc(var(--n) * 21)' }}
        >
          {item.name}
        </span>
        <span
          className="font-bold text-[#111] leading-[1.05]"
          style={{ fontSize: compact ? 'calc(var(--n) * 18)' : 'calc(var(--n) * 21)' }}
        >
          ${item.price}
        </span>
      </span>
    </button>
  );
}
