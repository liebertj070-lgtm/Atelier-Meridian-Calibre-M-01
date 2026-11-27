import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { BRAND, STRAP_OPTIONS, type StrapOption } from '../config/content';
import {
  getWatchFinish,
  WATCH_FINISHES,
  type WatchFinishId,
} from '../config/movement';
import {
  setDrawerOpen,
  setStrapId,
  setWatchFinish,
  stage,
  subscribeStage,
} from '../state/stage';
import { reverseCommissionSequence } from '../utils/commissionTimeline';

type WristSize = 'S' | 'M' | 'L';

const WRIST_SIZES: readonly { id: WristSize; range: string }[] = [
  { id: 'S', range: '150–165 mm' },
  { id: 'M', range: '165–180 mm' },
  { id: 'L', range: '180–195 mm' },
] as const;

const COUNTRIES = [
  'Switzerland',
  'United States',
  'United Kingdom',
  'France',
  'Germany',
  'Japan',
  'Singapore',
  'United Arab Emirates',
  'Other',
] as const;

interface FormErrors {
  name?: string;
  email?: string;
  country?: string;
}

export function AcquireDrawer() {
  const [open, setOpen] = useState(stage.drawerOpen);
  const [strapId, setStrapState] = useState<StrapOption['id']>(stage.strapId);
  const [watchFinish, setWatchFinishState] = useState<WatchFinishId>(stage.watchFinish);
  const [wristSize, setWristSize] = useState<WristSize>('M');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const nameErrId = useId();
  const emailErrId = useId();
  const countryErrId = useId();

  useEffect(() => {
    return subscribeStage(() => {
      setOpen(stage.drawerOpen);
      setStrapState(stage.strapId);
      setWatchFinishState(stage.watchFinish);
    });
  }, []);

  // Restore focus on close; capture & trap focus while open
  useEffect(() => {
    if (!open) {
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const raf = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const firstFocusable = panel.querySelector<HTMLElement>(
        'button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      firstFocusable?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (stage.commissionActive) {
          reverseCommissionSequence();
        } else {
          setDrawerOpen(false);
        }
        return;
      }

      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;

      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || !panel.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const handleClose = () => {
    if (stage.commissionActive) {
      reverseCommissionSequence();
    } else {
      setDrawerOpen(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: FormErrors = {};

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      nextErrors.name = 'Enter your full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!country) {
      nextErrors.country = 'Select a country for atelier allocation.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitted(true);
  };

  const selectedStrap =
    STRAP_OPTIONS.find((s) => s.id === strapId) ?? STRAP_OPTIONS[0];
  const selectedFinish = getWatchFinish(watchFinish);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[rgba(9,9,11,0.52)] backdrop-blur-[2px]">
      {/* Backdrop dismiss click area */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="flex-1"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="editorial-panel relative flex h-full w-full max-w-[440px] flex-col overflow-y-auto border-l border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] pb-5">
          <div>
            <p className="text-[12px] font-mono-tabular uppercase text-[var(--champagne)]">
              {BRAND.name} · {BRAND.calibre}
            </p>
            <h2
              id={titleId}
              className="font-display text-3xl text-[var(--bone)] mt-1"
            >
              Private Allocation
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close allocation drawer"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center border border-[var(--hairline)] text-[var(--ash)] hover:border-[var(--champagne)] hover:text-[var(--bone)] transition-colors shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Live 3D case finish selector */}
        <div className="mt-6">
          <p className="text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-2.5">
            Case Finish
          </p>
          <div className="grid grid-cols-2 gap-2">
            {WATCH_FINISHES.map((finish) => {
              const active = watchFinish === finish.id;
              return (
                <button
                  key={finish.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setWatchFinish(finish.id)}
                  className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2 border text-left transition-colors ${
                    active
                      ? 'border-[var(--champagne)] bg-[rgba(207,165,107,0.08)] text-[var(--bone)]'
                      : 'border-[var(--hairline)] bg-[rgba(16,16,20,0.6)] text-[var(--ash)] hover:text-[var(--bone)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 border border-[var(--hairline)]"
                    style={{ backgroundColor: finish.swatch }}
                  />
                  <span className="text-[13px] truncate">{finish.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live 3D strap selector */}
        <div className="mt-5">
          <p className="text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-2.5">
            Fitted Strap
          </p>
          <div className="grid grid-cols-1 gap-2">
            {STRAP_OPTIONS.map((option) => {
              const active = strapId === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStrapId(option.id)}
                  className={`min-h-[44px] flex items-center justify-between gap-3 px-3.5 py-2.5 border text-left transition-colors ${
                    active
                      ? 'border-[var(--champagne)] bg-[rgba(207,165,107,0.08)] text-[var(--bone)]'
                      : 'border-[var(--hairline)] bg-[rgba(16,16,20,0.6)] text-[var(--ash)] hover:text-[var(--bone)]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 border border-[var(--hairline)]"
                      style={{ backgroundColor: option.color }}
                    />
                    <span className="text-[13px]">{option.label}</span>
                  </span>
                  <span
                    className={`text-[12px] font-mono-tabular uppercase ${
                      active ? 'text-[var(--champagne)]' : 'text-[var(--ash)]'
                    }`}
                  >
                    {active ? 'Fitted' : 'Select'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {submitted ? (
          <div className="mt-7 flex flex-1 flex-col justify-between gap-6 border-t border-[var(--hairline)] pt-6">
            <div>
              <div className="inline-flex items-center gap-2 text-[var(--champagne)] mb-3">
                <Check className="h-4 w-4" aria-hidden="true" />
                <span className="text-[12px] font-mono-tabular uppercase">
                  Allocation Dossier
                </span>
              </div>
              <h3 className="font-display text-2xl text-[var(--bone)] mb-2">
                Reservation recorded (demo)
              </h3>
              <p className="text-[14px] leading-[1.6] text-[var(--ash)] mb-5">
                A Geneva concierge preview has been logged for {name.trim()}. No payment or real
                transmission occurred in this demonstration.
              </p>

              <dl className="grid grid-cols-1 gap-3 border border-[var(--hairline)] bg-[rgba(9,9,11,0.55)] p-4">
                <div>
                  <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
                    Client
                  </dt>
                  <dd className="text-[14px] text-[var(--bone)] mt-0.5">
                    {name.trim()} · {email.trim()}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
                    Region & Wrist Sizing
                  </dt>
                  <dd className="text-[14px] text-[var(--bone)] mt-0.5 tabular-nums">
                    {country} · Size {wristSize} (
                    {WRIST_SIZES.find((w) => w.id === wristSize)?.range})
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
                    Case & Strap Specification
                  </dt>
                  <dd className="text-[14px] text-[var(--champagne)] mt-0.5">
                    {selectedFinish.label} · {selectedStrap.label}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => reverseCommissionSequence()}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-[var(--bone)] text-[var(--obsidian)] hover:bg-[var(--champagne)] transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Return
              </button>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="min-h-[44px] px-4 py-2.5 text-[12px] font-mono-tabular uppercase border border-[var(--hairline)] text-[var(--ash)] hover:text-[var(--bone)] transition-colors"
              >
                Edit
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-1 flex-col gap-5">
            {/* Wrist Size S / M / L */}
            <div>
              <p className="text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-2">
                Wrist Size
              </p>
              <div className="grid grid-cols-3 gap-2">
                {WRIST_SIZES.map((sz) => {
                  const active = wristSize === sz.id;
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setWristSize(sz.id)}
                      className={`min-h-[44px] px-2 py-2 border text-center transition-colors ${
                        active
                          ? 'border-[var(--champagne)] bg-[rgba(207,165,107,0.08)] text-[var(--bone)]'
                          : 'border-[var(--hairline)] text-[var(--ash)] hover:text-[var(--bone)]'
                      }`}
                    >
                      <span className="block text-[13px] font-medium">{sz.id}</span>
                      <span className="block text-[12px] font-mono-tabular text-[var(--ash)]">
                        {sz.range.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Name */}
            <div>
              <label
                htmlFor="acquire-name"
                className="block text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-1.5"
              >
                Full Name
              </label>
              <input
                id="acquire-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? nameErrId : undefined}
                placeholder="Clara Vance"
                className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--obsidian)] px-3.5 py-2 text-[14px] text-[var(--bone)] placeholder:text-[rgba(163,157,146,0.45)] focus:border-[var(--champagne)]"
              />
              {errors.name && (
                <p id={nameErrId} className="mt-1.5 text-[12px] text-[#f08b97]">
                  {errors.name}
                </p>
              )}
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="acquire-email"
                className="block text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="acquire-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? emailErrId : undefined}
                placeholder="clara@domain.ch"
                className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--obsidian)] px-3.5 py-2 text-[14px] text-[var(--bone)] placeholder:text-[rgba(163,157,146,0.45)] focus:border-[var(--champagne)]"
              />
              {errors.email && (
                <p id={emailErrId} className="mt-1.5 text-[12px] text-[#f08b97]">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Country */}
            <div>
              <label
                htmlFor="acquire-country"
                className="block text-[12px] font-mono-tabular uppercase text-[var(--ash)] mb-1.5"
              >
                Country
              </label>
              <select
                id="acquire-country"
                required
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  if (errors.country) setErrors((prev) => ({ ...prev, country: undefined }));
                }}
                aria-invalid={Boolean(errors.country)}
                aria-describedby={errors.country ? countryErrId : undefined}
                className="min-h-[44px] w-full border border-[var(--hairline)] bg-[var(--obsidian)] px-3.5 py-2 text-[14px] text-[var(--bone)] focus:border-[var(--champagne)]"
              >
                <option value="">Select country</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {errors.country && (
                <p id={countryErrId} className="mt-1.5 text-[12px] text-[#f08b97]">
                  {errors.country}
                </p>
              )}
            </div>

            <div className="mt-auto flex items-center gap-3 border-t border-[var(--hairline)] pt-5">
              <button
                type="submit"
                className="min-h-[44px] flex-1 px-5 py-2.5 text-[13px] font-medium bg-[var(--bone)] text-[var(--obsidian)] hover:bg-[var(--champagne)] transition-colors"
              >
                Request Allocation
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2.5 text-[12px] font-mono-tabular uppercase border border-[var(--hairline)] text-[var(--ash)] hover:text-[var(--bone)] transition-colors"
              >
                Return
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
