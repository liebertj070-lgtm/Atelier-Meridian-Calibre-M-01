import { useEffect, useState } from 'react';
import { MOVEMENT_LAYERS, type LayerId } from '../config/movement';
import {
  setFocusLayer,
  setSectionCutEnabled,
  stage,
  subscribeStage,
} from '../state/stage';

export function LayerIndex() {
  const [state, setState] = useState(() => ({
    focusLayer: stage.focusLayer,
    lockedLayer: stage.lockedLayer,
    sectionCutEnabled: stage.sectionCutEnabled,
  }));

  useEffect(() => {
    return subscribeStage(() => {
      setState({
        focusLayer: stage.focusLayer,
        lockedLayer: stage.lockedLayer,
        sectionCutEnabled: stage.sectionCutEnabled,
      });
    });
  }, []);

  const handleSelect = (id: LayerId) => {
    setFocusLayer(id, true);
  };

  return (
    <div className="border-t border-[var(--hairline)] pt-4 mt-2">
      <div className="flex items-center justify-between gap-3 mb-3">
        <span className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
          Seven Axial Strata
        </span>

        <button
          type="button"
          aria-pressed={state.sectionCutEnabled}
          onClick={() => setSectionCutEnabled()}
          className={`min-h-[44px] px-3 py-1 text-[12px] font-mono-tabular uppercase border transition-colors whitespace-nowrap shrink-0 ${
            state.sectionCutEnabled
              ? 'border-[var(--ruby)] bg-[rgba(179,23,43,0.16)] text-[var(--bone)]'
              : 'border-[var(--hairline)] text-[var(--ash)] hover:text-[var(--bone)] hover:border-[var(--champagne)]'
          }`}
        >
          Meridian Cut {state.sectionCutEnabled ? 'On' : 'Off'}
        </button>
      </div>

      <ul className="divide-y divide-[var(--hairline)] border-y border-[var(--hairline)]">
        {MOVEMENT_LAYERS.map((layer) => {
          const isFocused = state.focusLayer === layer.id;
          const isLocked = state.lockedLayer === layer.id;
          return (
            <li key={layer.id}>
              <button
                type="button"
                aria-pressed={isLocked}
                onMouseEnter={() => setFocusLayer(layer.id, false)}
                onMouseLeave={() => setFocusLayer(null, false)}
                onFocus={() => setFocusLayer(layer.id, false)}
                onBlur={() => setFocusLayer(null, false)}
                onClick={() => handleSelect(layer.id)}
                className={`w-full flex items-center justify-between gap-3 py-2 px-1 text-left transition-colors min-h-[44px] ${
                  isFocused
                    ? 'text-[var(--champagne)]'
                    : 'text-[var(--bone)] hover:text-[var(--champagne)]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="text-[12px] font-mono-tabular text-[var(--ash)] shrink-0">
                    {String(layer.index).padStart(2, '0')}
                  </span>
                  <span className="text-[13px] font-medium truncate">
                    {layer.name}
                  </span>
                </span>
                <span className="text-[12px] font-mono-tabular text-[var(--ash)] shrink-0 hidden sm:inline">
                  {layer.materialLabel}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
