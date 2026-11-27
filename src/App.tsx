import { useEffect, useRef, useState } from 'react';
import { BRAND, CALIBRE_SPECS, CHAPTERS, NAV_LINKS } from './config/content';
import type { ChapterId } from './config/movement';
import { StageCanvas } from './scene/StageCanvas';
import { stage, subscribeStage } from './state/stage';
import { AcquireDrawer } from './ui/AcquireDrawer';
import { CadenceControls } from './ui/CadenceControls';
import { CalloutOverlay } from './ui/CalloutOverlay';
import { CustomCursor } from './ui/CustomCursor';
import { InspectionDock } from './ui/InspectionDock';
import { LayerIndex } from './ui/LayerIndex';
import { MagneticButton } from './ui/MagneticButton';
import { MetallurgyControls } from './ui/MetallurgyControls';
import { Preloader } from './ui/Preloader';
import {
  cleanupCommissionTimeline,
  skipCommissionSequence,
  startCommissionSequence,
} from './utils/commissionTimeline';
import {
  initScrollEngine,
  scrollToChapterSection,
  setScrollLocked,
} from './utils/scrollEngine';

export default function App() {
  const mainRef = useRef<HTMLElement>(null);
  const sweepRef = useRef<HTMLDivElement>(null);

  const [activeChapter, setActiveChapterState] = useState<ChapterId>(stage.chapter);
  const [drawerOpen, setDrawerOpenState] = useState<boolean>(stage.drawerOpen);
  const [uiDimmed, setUiDimmed] = useState<boolean>(stage.uiDimmed);
  const [commissionPlaying, setCommissionPlaying] = useState<boolean>(
    stage.commissionPlaying,
  );

  useEffect(() => {
    return subscribeStage(() => {
      setActiveChapterState(stage.chapter);
      setDrawerOpenState(stage.drawerOpen);
      setUiDimmed(stage.uiDimmed);
      setCommissionPlaying(stage.commissionPlaying);
    });
  }, []);

  useEffect(() => {
    if (!mainRef.current) return;
    const cleanupScroll = initScrollEngine(mainRef.current);
    return () => {
      cleanupScroll();
      cleanupCommissionTimeline();
    };
  }, []);

  useEffect(() => {
    setScrollLocked(drawerOpen);
    return () => setScrollLocked(false);
  }, [drawerOpen]);

  useEffect(() => {
    if (!commissionPlaying) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        skipCommissionSequence();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    const updateSweep = () => {
      const el = sweepRef.current;
      if (el) {
        const s = stage.meridianSweep;
        const visible = s > 0.005 && s < 0.995;
        el.style.opacity = visible ? '1' : '0';
        el.style.transform = `translate3d(-50%, 0, 0) scaleY(${Math.max(0.01, s)})`;
      }
      if (stage.commissionPlaying) {
        rafId = window.requestAnimationFrame(updateSweep);
      }
    };
    rafId = window.requestAnimationFrame(updateSweep);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.cancelAnimationFrame(rafId);
    };
  }, [commissionPlaying]);

  const handleLaunchCommission = () => {
    scrollToChapterSection('commission');
    startCommissionSequence();
  };

  return (
    <div className="relative min-h-screen bg-[var(--obsidian)] text-[var(--bone)] selection:bg-[var(--ruby)] selection:text-[var(--bone)]">
      {/* Meridian split-curtain Preloader */}
      <Preloader />
      {/* Precision pointer-fine CustomCursor */}
      <CustomCursor />

      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-4 focus:py-2 focus:bg-[var(--surface)] focus:text-[var(--bone)] focus:border focus:border-[var(--ruby)]"
      >
        Skip to main content
      </a>

      {/* Fixed 3D Stage Layer */}
      <StageCanvas />
      <div
        aria-hidden="true"
        className="meridian-line fixed left-1/2 top-0 bottom-0 z-[1] -translate-x-1/2 pointer-events-none"
      />
      {/* Active 1px Meridian sweep during 0.0-0.8s Commission start */}
      <div
        ref={sweepRef}
        aria-hidden="true"
        className="fixed left-1/2 top-0 bottom-0 z-[35] w-px origin-top bg-[var(--champagne)] pointer-events-none opacity-0 transition-opacity duration-150"
      />
      <p className="sr-only">
        Interactive 3D horological stage presenting the Atelier Meridian Calibre M-01 skeleton
        flying tourbillon timepiece in Grade 5 titanium, 18k champagne gold, synthetic ruby, and
        sapphire crystal.
      </p>

      {/* Non-stage UI layer dimmed to 15% during the 3.2 s Commission assembly */}
      <div
        className={`transition-opacity duration-300 ${
          uiDimmed ? 'opacity-15 pointer-events-none' : 'opacity-100'
        }`}
      >
        <CalloutOverlay />

        {/* Fixed Header (72px desktop / 56px mobile, 3-zone Top Bar Contract) */}
        <header className="header-surface fixed top-0 left-0 right-0 z-40 h-[56px] md:h-[72px]">
          <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 md:gap-8 px-4 sm:px-6 lg:px-10">
            <a
              href="#genesis"
              onClick={(e) => {
                e.preventDefault();
                scrollToChapterSection('genesis');
              }}
              className="font-display text-xl md:text-2xl tracking-tight text-[var(--bone)] whitespace-nowrap shrink-0"
            >
              {BRAND.name}
            </a>

            <nav aria-label="Chapters" className="hidden md:flex items-center gap-7">
              {NAV_LINKS.map((link) => {
                const isActive = activeChapter === link.id;
                return (
                  <a
                    key={link.id}
                    href={`#${link.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToChapterSection(link.id);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative py-1 text-[13px] tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-[var(--champagne)]'
                        : 'text-[var(--ash)] hover:text-[var(--bone)]'
                    }`}
                  >
                    {link.label}
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 right-0 -bottom-0.5 h-px bg-[var(--champagne)] transition-opacity duration-200 ${
                        isActive ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  </a>
                );
              })}
            </nav>

            <div className="flex items-center shrink-0">
              <MagneticButton
                type="button"
                onClick={handleLaunchCommission}
                className="min-h-[44px] px-4 md:px-5 py-2 text-[12px] font-mono-tabular uppercase border border-[var(--hairline)] bg-[var(--surface)] text-[var(--bone)] hover:border-[var(--champagne)] hover:text-[var(--champagne)] transition-colors whitespace-nowrap shrink-0"
              >
                Reserve
              </MagneticButton>
            </div>
          </div>
        </header>

        {/* Main Scroll Chapters */}
        <main id="main-content" ref={mainRef} className="relative z-10 pointer-events-none">
          {CHAPTERS.map((chapter) => {
            const isLeft = chapter.panelSide === 'left';
            const headingId = `heading-${chapter.id}`;

            return (
              <section
                key={chapter.id}
                id={chapter.id}
                aria-labelledby={headingId}
                className="chapter-safe-zone mx-auto flex min-h-[115dvh] max-w-[1440px] flex-col justify-end md:justify-center px-4 sm:px-6 lg:px-10"
              >
                <div
                  className={`flex w-full ${
                    isLeft ? 'md:justify-start' : 'md:justify-end'
                  }`}
                >
                  <article className="editorial-panel pointer-events-auto w-full max-h-[45dvh] md:max-h-none overflow-y-auto md:overflow-visible md:max-w-[min(520px,42vw)] p-5 sm:p-6 md:p-8">
                    <div
                      aria-hidden="true"
                      className="mx-auto mb-3 h-0.5 w-8 bg-[var(--hairline)] md:hidden"
                    />
                    <p className="text-[12px] font-mono-tabular uppercase text-[var(--champagne)] mb-2">
                      <span>{chapter.indexLabel}</span>
                      <span className="mx-2 text-[var(--hairline)]" aria-hidden="true">
                        ·
                      </span>
                      <span>{chapter.eyebrow}</span>
                    </p>

                    {chapter.id === 'genesis' ? (
                      <h1
                        id={headingId}
                        className="font-display font-normal text-[var(--bone)] leading-[1.05] text-balance mb-3 text-[clamp(2.5rem,5vw,4.5rem)]"
                      >
                        {chapter.title}
                      </h1>
                    ) : (
                      <h2
                        id={headingId}
                        className="font-display font-normal text-[var(--bone)] leading-[1.05] text-balance mb-3 text-[clamp(2rem,3.6vw,3rem)]"
                      >
                        {chapter.title}
                      </h2>
                    )}

                    <p className="text-[15px] md:text-[17px] leading-[1.6] text-[var(--ash)] mb-5">
                      {chapter.description}
                    </p>

                    {chapter.id === 'genesis' && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <MagneticButton
                          type="button"
                          onClick={() => scrollToChapterSection('anatomy')}
                          className="min-h-[44px] px-5 py-2.5 text-[13px] font-medium bg-[var(--bone)] text-[var(--obsidian)] hover:bg-[var(--champagne)] transition-colors whitespace-nowrap shrink-0"
                        >
                          Explore architecture
                        </MagneticButton>
                        <MagneticButton
                          type="button"
                          onClick={handleLaunchCommission}
                          className="min-h-[44px] px-5 py-2.5 text-[13px] font-medium border border-[var(--hairline)] text-[var(--bone)] hover:border-[var(--champagne)] hover:text-[var(--champagne)] transition-colors whitespace-nowrap shrink-0"
                        >
                          Reserve
                        </MagneticButton>
                      </div>
                    )}

                    {chapter.id === 'anatomy' && <LayerIndex />}
                    {chapter.id === 'cadence' && <CadenceControls />}
                    {chapter.id === 'metallurgy' && <MetallurgyControls />}

                    {chapter.id === 'commission' && (
                      <>
                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 border-t border-[var(--hairline)] pt-4 mt-2">
                          {CALIBRE_SPECS.map((spec) => (
                            <div key={spec.label}>
                              <dt className="text-[12px] font-mono-tabular uppercase text-[var(--ash)]">
                                {spec.label}
                              </dt>
                              <dd className="text-[14px] text-[var(--bone)] mt-0.5 tabular-nums">
                                {spec.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                        <div className="mt-5 flex flex-wrap items-center gap-3 pt-1">
                          <MagneticButton
                            type="button"
                            onClick={handleLaunchCommission}
                            className="min-h-[44px] px-5 py-2.5 text-[13px] font-medium bg-[var(--bone)] text-[var(--obsidian)] hover:bg-[var(--champagne)] transition-colors whitespace-nowrap shrink-0"
                          >
                            Begin Commission
                          </MagneticButton>
                        </div>
                      </>
                    )}
                  </article>
                </div>
              </section>
            );
          })}
        </main>

        {/* Footer */}
        <footer className="relative z-10 pointer-events-auto border-t border-[var(--hairline)] bg-[var(--obsidian)] pb-[112px]">
          <div className="mx-auto flex max-w-[1440px] flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 py-8 text-[12px] font-mono-tabular text-[var(--ash)]">
            <div>
              <span>{BRAND.name}</span>
              <span className="mx-2 text-[var(--hairline)]" aria-hidden="true">
                ·
              </span>
              <span>{BRAND.calibre}</span>
              <span className="mx-2 text-[var(--hairline)]" aria-hidden="true">
                ·
              </span>
              <span>{BRAND.origin}</span>
            </div>
            <button
              type="button"
              onClick={() => scrollToChapterSection('genesis')}
              className="min-h-[44px] text-[var(--ash)] hover:text-[var(--bone)] transition-colors"
            >
              Return to top
            </button>
          </div>
        </footer>

        {/* Inspection Dock */}
        <InspectionDock />
      </div>

      {/* Subtle Esc skip control visible during the 3.2 s Commission assembly */}
      {commissionPlaying && uiDimmed && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
          <button
            type="button"
            onClick={() => skipCommissionSequence()}
            className="min-h-[44px] px-4 py-2 text-[12px] font-mono-tabular uppercase border border-[var(--hairline)] bg-[rgba(16,16,20,0.88)] text-[var(--ash)] hover:text-[var(--bone)] hover:border-[var(--champagne)] transition-colors"
          >
            Press Esc to skip
          </button>
        </div>
      )}

      {/* Commission Allocation Drawer */}
      <AcquireDrawer />
    </div>
  );
}
