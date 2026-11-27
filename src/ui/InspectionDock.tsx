import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  getWatchFinish,
  WATCH_FINISHES,
  type QualityTier,
  type WatchFinishId,
} from '../config/movement';
import {
  setQualityTier,
  setWatchFinish,
  stage,
  subscribeStage,
  toggleDock,
} from '../state/stage';

const TIERS: readonly { id: QualityTier; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'lite', label: 'Lite' },
];

export function InspectionDock() {
  const [snapshot, setSnapshot] = useState(() => ({
    chapterIndex: stage.chapterIndex,
    tier: stage.tier,
    dockOpen: stage.dockOpen,
    azimuthDeg: stage.azimuthDeg,
    elevationDeg: stage.elevationDeg,
    watchFinish: stage.watchFinish,
  }));
  const [mobileFinishesOpen, setMobileFinishesOpen] = useState(false);

  useEffect(() => {
    return subscribeStage(() => {
      setSnapshot({
        chapterIndex: stage.chapterIndex,
        tier: stage.tier,
        dockOpen: stage.dockOpen,
        azimuthDeg: stage.azimuthDeg,
        elevationDeg: stage.elevationDeg,
        watchFinish: stage.watchFinish,
      });
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'h' || event.key === 'H') {
        toggleDock();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const chapterDisplay = `${String(snapshot.chapterIndex + 1).padStart(2, '0')} / 05`;
  const activeFinish = getWatchFinish(snapshot.watchFinish);

  const handleFinishSelect = (id: WatchFinishId) => {
    setWatchFinish(id);
  };

  return (
    <aside
      aria-label="Inspection dock"
      className="fixed bottom-3 left-1/2 z-50 -translate-x-1/2 w-[min(94vw,940px)] pointer-events-none"
    >
      {/* Desktop collapse toggle */}
      <div className="hidden md:flex justify-center mb-1.5">
        <button
          type="button"
          onClick={() => toggleDock()}
          aria-expanded={snapshot.dockOpen}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 text-[12px] font-mono-tabular uppercase text-[var(--ash)] hover:text-[var(--bone)] bg-[rgba(16,16,20,0.88)] border border-[var(--hairline)] transition-colors"
        >
          {snapshot.dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hide Dock</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Show Dock</span>
            </>
          )}
        </button>
      </div>

      {/* Desktop dock bar */}
      {snapshot.dockOpen && (
        <div className="hidden md:flex items-center justify-between gap-4 px-5 py-2.5 editorial-panel pointer-events-auto">
          <div className="flex items-center gap-4 text-[12px] font-mono-tabular text-[var(--bone)] whitespace-nowrap shrink-0">
            <span>{chapterDisplay}</span>
            <span className="text-[var(--hairline)]" aria-hidden="true">
              |
            </span>
            <span className="text-[var(--ash)]">
              AZ {String(snapshot.azimuthDeg).padStart(3, '0')}°
            </span>
            <span className="text-[var(--ash)]">
              EL {snapshot.elevationDeg >= 0 ? '+' : ''}
              {snapshot.elevationDeg}°
            </span>
          </div>

          {/* Watch finish colorway swatches */}
          <div
            role="group"
            aria-label="Watch case finish"
            className="flex items-center gap-2 px-2.5 py-1 bg-[var(--obsidian)] border border-[var(--hairline)] shrink-0"
          >
            <span className="text-[12px] font-mono-tabular uppercase text-[var(--ash)] mr-1">
              {activeFinish.shortLabel}
            </span>
            {WATCH_FINISHES.map((finish) => {
              const active = snapshot.watchFinish === finish.id;
              return (
                <button
                  key={finish.id}
                  type="button"
                  aria-label={`Select ${finish.label} finish`}
                  aria-pressed={active}
                  title={finish.label}
                  onClick={() => handleFinishSelect(finish.id)}
                  className={`h-6 w-6 flex items-center justify-center border transition-all ${
                    active
                      ? 'border-[var(--champagne)] scale-105'
                      : 'border-[var(--hairline)] opacity-75 hover:opacity-100 hover:border-[var(--bone)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 block"
                    style={{ backgroundColor: finish.swatch }}
                  />
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Render quality tier"
            className="flex items-center gap-1 p-0.5 bg-[var(--obsidian)] border border-[var(--hairline)] shrink-0"
          >
            {TIERS.map((tier) => {
              const active = snapshot.tier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setQualityTier(tier.id, true)}
                  className={`px-3 py-1 text-[12px] font-mono-tabular uppercase transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--graphite)] text-[var(--champagne)]'
                      : 'text-[var(--ash)] hover:text-[var(--bone)]'
                  }`}
                >
                  {tier.label}
                </button>
              );
            })}
          </div>

          <div className="hidden xl:block text-[12px] font-mono-tabular text-[var(--ash)] whitespace-nowrap shrink-0">
            Drag 360° · R Reset · H Dock
          </div>
        </div>
      )}

      {/* Mobile upward finish selector popover */}
      {mobileFinishesOpen && (
        <div
          role="group"
          aria-label="Watch case finish"
          className="md:hidden mb-2 grid grid-cols-4 gap-1.5 p-1.5 editorial-panel pointer-events-auto"
        >
          {WATCH_FINISHES.map((finish) => {
            const active = snapshot.watchFinish === finish.id;
            return (
              <button
                key={finish.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  handleFinishSelect(finish.id);
                  setMobileFinishesOpen(false);
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 px-1.5 py-1 border text-center transition-colors ${
                  active
                    ? 'border-[var(--champagne)] bg-[var(--graphite)] text-[var(--champagne)]'
                    : 'border-[var(--hairline)] bg-[var(--obsidian)] text-[var(--ash)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-3 w-3 border border-[var(--hairline)]"
                  style={{ backgroundColor: finish.swatch }}
                />
                <span className="text-[11px] font-mono-tabular leading-none truncate max-w-full">
                  {finish.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Mobile compact single-row dock (counter + finish swatch + tier toggle) */}
      <div className="flex md:hidden items-center justify-between gap-2 px-2.5 py-1 editorial-panel pointer-events-auto">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[12px] font-mono-tabular text-[var(--bone)] whitespace-nowrap">
            {chapterDisplay}
          </span>
          <button
            type="button"
            aria-expanded={mobileFinishesOpen}
            aria-label={`Watch finish: ${activeFinish.label}. Tap to switch`}
            onClick={() => setMobileFinishesOpen((prev) => !prev)}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center border border-[var(--hairline)] bg-[var(--obsidian)] hover:border-[var(--champagne)] transition-colors"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 border border-[var(--hairline)]"
              style={{ backgroundColor: activeFinish.swatch }}
            />
          </button>
        </div>

        <div
          role="group"
          aria-label="Render quality tier"
          className="flex items-center gap-1 p-0.5 bg-[var(--obsidian)] border border-[var(--hairline)] shrink-0"
        >
          {TIERS.map((tier) => {
            const active = snapshot.tier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                aria-pressed={active}
                onClick={() => setQualityTier(tier.id, true)}
                className={`min-h-[44px] px-2 py-1 text-[12px] font-mono-tabular uppercase transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--graphite)] text-[var(--champagne)]'
                    : 'text-[var(--ash)] hover:text-[var(--bone)]'
                }`}
              >
                {tier.label}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
