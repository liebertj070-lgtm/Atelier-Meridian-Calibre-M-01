import { useEffect, useRef, useState } from 'react';
import { setFrequencyHz, setSlowMotion, stage, subscribeStage } from '../state/stage';

const FREQ_OPTIONS: readonly { hz: 4 | 5 | 0; label: string; sub: string }[] = [
  { hz: 4, label: '4 Hz', sub: '28,800 vph' },
  { hz: 5, label: '5 Hz', sub: '36,000 vph' },
  { hz: 0, label: 'Zero-G', sub: 'Halted' },
];

export function CadenceControls() {
  const [state, setState] = useState(() => ({
    frequencyHz: stage.frequencyHz,
    slowMotion: stage.slowMotion,
    oscillatorPaused: stage.oscillatorPaused,
  }));
  const [beats, setBeats] = useState(0);
  const lastSampleRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : 0);

  useEffect(() => {
    return subscribeStage(() => {
      setState({
        frequencyHz: stage.frequencyHz,
        slowMotion: stage.slowMotion,
        oscillatorPaused: stage.oscillatorPaused,
      });
    });
  }, []);

  // Live beat counter updated at 4 Hz (250 ms), never per frame (§6.3 #3)
  useEffect(() => {
    lastSampleRef.current = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dtSec = (now - lastSampleRef.current) / 1000;
      lastSampleRef.current = now;

      if (stage.oscillatorPaused || stage.frequencyHz === 0) return;
      const scale = stage.slowMotion ? 1 / 8 : 1;
      const bps = stage.frequencyHz * 2 * scale;
      setBeats((prev) => prev + bps * dtSec);
    }, 250);

    return () => window.clearInterval(timer);
  }, []);

  const isActive = !state.oscillatorPaused && state.frequencyHz !== 0;
  const realBps = isActive ? state.frequencyHz * 2 : 0;
  const vph = isActive ? state.frequencyHz * 7200 : 0;

  return (
    <div className="border-t border-[var(--hairline)] pt-4 mt-2 space-y-4">
      {/* Frequency selector */}
      <div>
        <span className="block text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-2">
          Oscillator Frequency
        </span>
        <div
          role="group"
          aria-label="Oscillator frequency"
          className="grid grid-cols-3 gap-1.5"
        >
          {FREQ_OPTIONS.map((opt) => {
            const active = state.frequencyHz === opt.hz;
            return (
              <button
                key={opt.hz}
                type="button"
                aria-pressed={active}
                onClick={() => setFrequencyHz(opt.hz)}
                className={`min-h-[44px] px-3 py-2 text-left border transition-colors ${
                  active
                    ? 'border-[var(--champagne)] bg-[var(--graphite)] text-[var(--champagne)]'
                    : 'border-[var(--hairline)] bg-[var(--obsidian)] text-[var(--bone)] hover:border-[var(--champagne)]'
                }`}
              >
                <span className="block text-[13px] font-medium leading-tight">
                  {opt.label}
                </span>
                <span className="block text-[12px] font-mono-tabular text-[var(--ash)] mt-0.5">
                  {opt.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Slow-motion toggle (1/8x default for 60fps legibility) */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="block text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
            Observation Rate
          </span>
          <span className="text-[12px] text-[var(--ash)]">
            {state.slowMotion
              ? '1/8× slow motion prevents 60 fps aliasing'
              : '1× real-time escapement speed'}
          </span>
        </div>

        <div
          role="group"
          aria-label="Slow motion speed"
          className="flex items-center gap-1 p-0.5 bg-[var(--obsidian)] border border-[var(--hairline)] shrink-0"
        >
          <button
            type="button"
            aria-pressed={state.slowMotion}
            onClick={() => setSlowMotion(true)}
            className={`min-h-[44px] px-3 py-1 text-[12px] font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${
              state.slowMotion
                ? 'bg-[var(--graphite)] text-[var(--champagne)]'
                : 'text-[var(--ash)] hover:text-[var(--bone)]'
            }`}
          >
            1/8×
          </button>
          <button
            type="button"
            aria-pressed={!state.slowMotion}
            onClick={() => setSlowMotion(false)}
            className={`min-h-[44px] px-3 py-1 text-[12px] font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${
              !state.slowMotion
                ? 'bg-[var(--graphite)] text-[var(--champagne)]'
                : 'text-[var(--ash)] hover:text-[var(--bone)]'
            }`}
          >
            1×
          </button>
        </div>
      </div>

      {/* Live 4 Hz beat telemetry */}
      <dl className="grid grid-cols-3 gap-3 border-t border-[var(--hairline)] pt-3">
        <div>
          <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
            Beats / s
          </dt>
          <dd className="text-[15px] font-mono-tabular text-[var(--bone)] mt-0.5">
            {realBps.toFixed(1)}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
            Rate
          </dt>
          <dd className="text-[15px] font-mono-tabular text-[var(--bone)] mt-0.5">
            {vph.toLocaleString()}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
            Impulses
          </dt>
          <dd className="text-[15px] font-mono-tabular text-[var(--champagne)] mt-0.5">
            {Math.floor(beats).toLocaleString()}
          </dd>
        </div>
      </dl>
    </div>
  );
}
