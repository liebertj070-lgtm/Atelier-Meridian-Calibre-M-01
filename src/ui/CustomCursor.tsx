import { useEffect, useRef, useState } from 'react';
import { stage, subscribeStage } from '../state/stage';

type CursorMode = 'default' | 'stage' | 'action' | 'hidden';

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<CursorMode>('hidden');
  const [pressed, setPressed] = useState(false);

  const cursorRef = useRef<HTMLDivElement>(null);
  const posRef = useRef({ x: -100, y: -100, tx: -100, ty: -100, visible: false });
  const modeRef = useRef<CursorMode>('hidden');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: fine)');
    const sync = () => setEnabled(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const updateMode = (next: CursorMode) => {
      if (modeRef.current !== next) {
        modeRef.current = next;
        setMode(next);
      }
    };

    const classifyTarget = (target: EventTarget | null): CursorMode => {
      if (stage.drawerOpen || stage.commissionPlaying) return 'hidden';
      const el = target as HTMLElement | null;
      if (!el) return 'default';

      if (
        el.closest(
          'input, select, textarea, [contenteditable="true"], [role="dialog"]',
        )
      ) {
        return 'hidden';
      }
      if (el.closest('a, button, [role="button"]')) {
        return 'action';
      }
      if (el.tagName === 'CANVAS') {
        return 'stage';
      }
      return 'default';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      posRef.current.tx = e.clientX;
      posRef.current.ty = e.clientY;
      if (!posRef.current.visible) {
        posRef.current.x = e.clientX;
        posRef.current.y = e.clientY;
        posRef.current.visible = true;
      }
      updateMode(classifyTarget(e.target));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      setPressed(true);
    };

    const onPointerUp = () => {
      setPressed(false);
    };

    const onMouseLeave = () => {
      posRef.current.visible = false;
      updateMode('hidden');
    };

    const unsubStage = subscribeStage(() => {
      if (stage.drawerOpen || stage.commissionPlaying) {
        updateMode('hidden');
      }
    });

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);

    let rafId = 0;
    const tick = () => {
      const el = cursorRef.current;
      const p = posRef.current;
      if (el && p.visible) {
        p.x += (p.tx - p.x) * 0.28;
        p.y += (p.ty - p.y) * 0.28;
        el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      unsubStage();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseleave', onMouseLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  const isHidden = mode === 'hidden';
  const isStage = mode === 'stage';
  const isAction = mode === 'action';

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className={`fixed left-0 top-0 z-[75] pointer-events-none transition-opacity duration-150 ${
        isHidden ? 'opacity-0' : 'opacity-100'
      }`}
      style={{ transform: 'translate3d(-100px, -100px, 0)' }}
    >
      <div
        className={`-translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full border transition-all duration-150 ${
          isStage
            ? pressed
              ? 'h-12 w-12 border-[var(--champagne)] bg-[rgba(207,165,107,0.08)]'
              : 'h-10 w-10 border-[rgba(236,230,218,0.45)]'
            : isAction
              ? 'h-8 w-8 border-[var(--ruby)] bg-[rgba(179,23,43,0.12)]'
              : 'h-5 w-5 border-[rgba(236,230,218,0.32)]'
        }`}
      >
        {isStage ? (
          <span className="text-[10px] font-mono-tabular text-[var(--champagne)] tracking-wider">
            360°
          </span>
        ) : (
          <span
            className={`block h-1 w-1 rounded-full transition-colors ${
              isAction ? 'bg-[var(--ruby)]' : 'bg-[var(--champagne)]'
            }`}
          />
        )}
      </div>
    </div>
  );
}
