export default function ViewToggle({ introDone, mode, onChangeMode }) {
  const isSets = mode === 'sets';

  return (
    <div
      id="toggle"
      role="group"
      aria-label="View mode"
      className={`ui ${introDone ? 'intro-done' : ''} fixed z-[5] bg-white rounded-full flex flex-col items-center justify-between overflow-hidden`}
      style={{
        right: 'calc(var(--n) * 30)',
        top: '50%',
        transform: 'translateY(-60%)',
        width: 'calc(var(--n) * 42)',
        height: 'calc(var(--n) * 156)',
        padding: 'calc(var(--n) * 4)',
        boxShadow: '0 4px 18px rgba(0, 0, 0, 0.14)',
      }}
    >
      {/* Sliding black active knob */}
      <div
        aria-hidden="true"
        className="absolute rounded-full bg-[#111] pointer-events-none"
        style={{
          left: 'calc(var(--n) * 4)',
          right: 'calc(var(--n) * 4)',
          top: 'calc(var(--n) * 4)',
          height: 'calc(50% - var(--n) * 4)',
          transform: isSets ? 'translateY(100%)' : 'translateY(0%)',
          transition: 'transform 0.45s cubic-bezier(0.6, 0, 0.2, 1)',
        }}
      />

      <button
        type="button"
        aria-pressed={mode === 'figures'}
        onClick={() => onChangeMode('figures')}
        className="relative z-[1] w-full flex-1 flex items-center justify-center cursor-pointer font-extrabold tracking-[0.06em] transition-colors duration-300"
        style={{
          fontSize: 'calc(var(--n) * 14)',
          color: mode === 'figures' ? '#fff' : '#111',
        }}
      >
        <span className="block -rotate-90 whitespace-nowrap">FIGURES</span>
      </button>

      <button
        type="button"
        aria-pressed={mode === 'sets'}
        onClick={() => onChangeMode('sets')}
        className="relative z-[1] w-full flex-1 flex items-center justify-center cursor-pointer font-extrabold tracking-[0.06em] transition-colors duration-300"
        style={{
          fontSize: 'calc(var(--n) * 14)',
          color: mode === 'sets' ? '#fff' : '#111',
        }}
      >
        <span className="block -rotate-90 whitespace-nowrap">SETS</span>
      </button>
    </div>
  );
}
