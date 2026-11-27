import { useEffect, useState } from 'react';
import { SPECIMENS } from '../config/content';
import {
  WATCH_FINISHES,
  type SpecimenId,
  type WatchFinishId,
} from '../config/movement';
import {
  setActiveSpecimen,
  setWatchFinish,
  stage,
  subscribeStage,
} from '../state/stage';

export function MetallurgyControls() {
  const [activeId, setActiveId] = useState<SpecimenId>(stage.activeSpecimen);
  const [watchFinish, setWatchFinishState] = useState<WatchFinishId>(stage.watchFinish);

  useEffect(() => {
    return subscribeStage(() => {
      setActiveId(stage.activeSpecimen);
      setWatchFinishState(stage.watchFinish);
    });
  }, []);

  const current = SPECIMENS.find((s) => s.id === activeId) ?? SPECIMENS[0];

  return (
    <div className="border-t border-[var(--hairline)] pt-4 mt-2 space-y-4">
      {/* Case Colorway selector */}
      <div>
        <span className="block text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-2">
          Case Colorway
        </span>
        <div
          role="group"
          aria-label="Watch case finish"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
        >
          {WATCH_FINISHES.map((finish) => {
            const active = watchFinish === finish.id;
            return (
              <button
                key={finish.id}
                type="button"
                aria-pressed={active}
                onClick={() => setWatchFinish(finish.id)}
                className={`min-h-[44px] flex items-center gap-2 px-2.5 py-2 text-left border transition-colors ${
                  active
                    ? 'border-[var(--champagne)] bg-[var(--graphite)] text-[var(--champagne)]'
                    : 'border-[var(--hairline)] bg-[var(--obsidian)] text-[var(--bone)] hover:border-[var(--champagne)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 border border-[var(--hairline)]"
                  style={{ backgroundColor: finish.swatch }}
                />
                <span className="text-[12px] font-medium leading-tight truncate">
                  {finish.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="block text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-2">
          Material Specimens
        </span>
        <div
          role="group"
          aria-label="Material specimens"
          className="grid grid-cols-2 gap-1.5"
        >
          {SPECIMENS.map((spec) => {
            const active = spec.id === activeId;
            return (
              <button
                key={spec.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveSpecimen(spec.id)}
                className={`min-h-[44px] px-3 py-2 text-left border transition-colors ${
                  active
                    ? 'border-[var(--champagne)] bg-[var(--graphite)] text-[var(--champagne)]'
                    : 'border-[var(--hairline)] bg-[var(--obsidian)] text-[var(--bone)] hover:border-[var(--champagne)]'
                }`}
              >
                <span className="block text-[13px] font-medium leading-tight truncate">
                  {spec.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected specimen data card */}
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[var(--hairline)] pt-3">
        <div>
          <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
            Composition
          </dt>
          <dd className="text-[14px] text-[var(--bone)] mt-0.5">{current.composition}</dd>
        </div>
        <div>
          <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
            Finish
          </dt>
          <dd className="text-[14px] text-[var(--bone)] mt-0.5">{current.finish}</dd>
        </div>
        <div>
          <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
            Hardness
          </dt>
          <dd className="text-[14px] font-mono-tabular text-[var(--champagne)] mt-0.5">
            {current.hardness}
          </dd>
        </div>
      </dl>
    </div>
  );
}
