import { MOVEMENT_LAYERS } from '../config/movement';
import { calloutDomRefs } from '../scene/Callouts';

export function CalloutOverlay() {
  return (
    <div
      ref={(el) => {
        calloutDomRefs.container = el;
      }}
      aria-hidden="true"
      className="fixed inset-0 z-20 pointer-events-none hidden md:block transition-opacity duration-150"
      style={{ opacity: 0 }}
    >
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        {MOVEMENT_LAYERS.map((layer) => (
          <line
            key={layer.id}
            ref={(el) => {
              calloutDomRefs.lines[layer.id] = el;
            }}
            x1={0}
            y1={0}
            x2={0}
            y2={0}
            stroke="rgba(207, 165, 107, 0.55)"
            strokeWidth={1}
          />
        ))}
      </svg>

      {MOVEMENT_LAYERS.map((layer) => (
        <div
          key={layer.id}
          ref={(el) => {
            calloutDomRefs.items[layer.id] = el;
          }}
          className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
        >
          <div className="bg-[rgba(16,16,20,0.82)] border border-[var(--hairline)] px-2.5 py-1">
            <div className="text-[12px] font-mono-tabular text-[var(--champagne)] leading-tight whitespace-nowrap">
              {String(layer.index).padStart(2, '0')} · {layer.name}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
