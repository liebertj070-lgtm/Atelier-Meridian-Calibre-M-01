import { useRef, type ButtonHTMLAttributes, type MouseEvent } from 'react';
import { prefersReducedMotion } from '../utils/scrollEngine';

type MagneticButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * Primary CTA button with subtle damped magnetic attraction on pointer:fine devices.
 */
export function MagneticButton({
  children,
  className = '',
  onMouseMove,
  onMouseLeave,
  ...rest
}: MagneticButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    onMouseMove?.(e);
    if (prefersReducedMotion()) return;
    if (typeof window !== 'undefined' && !window.matchMedia?.('(pointer: fine)').matches) {
      return;
    }

    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = ((e.clientX - cx) / Math.max(1, rect.width / 2)) * 4;
    const dy = ((e.clientY - cy) / Math.max(1, rect.height / 2)) * 3;
    el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  };

  const handleMouseLeave = (e: MouseEvent<HTMLButtonElement>) => {
    onMouseLeave?.(e);
    const el = btnRef.current;
    if (el) {
      el.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  return (
    <button
      ref={btnRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`transition-transform duration-200 ease-out ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
