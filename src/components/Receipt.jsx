import { useRef, useState } from 'react';

export default function Receipt({ figure, open, onAddDrop }) {
  const [btnHovered, setBtnHovered] = useState(false);
  const btnRef = useRef(null);

  const subtotal = figure.items.reduce((acc, it) => acc + it.price, 0);
  const discount = subtotal * 0.1;
  const total = subtotal - discount;

  return (
    <aside
      id="rc"
      aria-label="Drop receipt"
      aria-hidden={!open}
      className={open ? 'open' : ''}
    >
      <div className="text-center">
        <div
          className="font-black italic leading-none tracking-[-0.01em]"
          style={{ fontSize: 'calc(var(--n) * 40)' }}
        >
          FIGGO
          <span
            className="not-italic font-extrabold"
            style={{
              fontSize: '0.35em',
              position: 'relative',
              top: '-0.95em',
              marginLeft: '0.03em',
            }}
          >
            ®
          </span>
        </div>

        <div
          className="font-semibold tracking-[0.08em] text-[#444] uppercase"
          style={{
            fontSize: 'calc(var(--n) * 12)',
            marginTop: 'calc(var(--n) * 6)',
          }}
        >
          DROP {figure.num} · {figure.series} SERIES · VINYL
        </div>
      </div>

      <ol
        style={{
          marginTop: 'calc(var(--n) * 16)',
          borderTop: '1px dashed #999',
        }}
      >
        {figure.items.map((item, i) => (
          <li
            key={item.name}
            className="grid items-baseline font-bold"
            style={{
              gridTemplateColumns: 'calc(var(--n) * 26) 1fr auto',
              fontSize: 'calc(var(--n) * 16)',
              padding: 'calc(var(--n) * 9) 0',
              borderBottom: '1px dashed #ccc',
            }}
          >
            <span className="text-[#888]">{`0${i + 1}`}</span>
            <span>{item.name}</span>
            <span>${item.price}</span>
          </li>
        ))}
      </ol>

      <div
        className="flex flex-col text-[#555] font-semibold"
        style={{
          marginTop: 'calc(var(--n) * 12)',
          gap: 'calc(var(--n) * 4)',
          fontSize: 'calc(var(--n) * 13)',
        }}
      >
        <div className="flex justify-between">
          <span>SUBTOTAL</span>
          <span>${subtotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>WHOLE DROP −10%</span>
          <span>−${discount.toFixed(2)}</span>
        </div>
      </div>

      <div
        className="flex items-baseline justify-between font-black"
        style={{
          marginTop: 'calc(var(--n) * 8)',
          fontSize: 'calc(var(--n) * 34)',
          lineHeight: 1,
        }}
      >
        <span>TOTAL</span>
        <span>${total.toFixed(2)}</span>
      </div>

      <button
        ref={btnRef}
        type="button"
        onClick={() => onAddDrop(figure, btnRef.current)}
        onMouseEnter={() => setBtnHovered(true)}
        onMouseLeave={() => setBtnHovered(false)}
        className="w-full text-white font-extrabold tracking-[0.08em] cursor-pointer transition-colors duration-200 flex items-center justify-center"
        style={{
          marginTop: 'calc(var(--n) * 14)',
          height: 'calc(var(--n) * 42)',
          fontSize: 'calc(var(--n) * 14)',
          backgroundColor: btnHovered ? figure.color : '#111',
        }}
      >
        ADD WHOLE DROP TO BAG →
      </button>

      <div
        className="rc-barcode"
        aria-hidden="true"
        style={{ marginTop: 'calc(var(--n) * 14)' }}
      />

      <p
        className="text-center font-bold tracking-[0.1em] text-[#111]"
        style={{
          marginTop: 'calc(var(--n) * 10)',
          fontSize: 'calc(var(--n) * 11)',
        }}
      >
        THANK YOU FOR COLLECTING FIGGO.
      </p>
    </aside>
  );
}
