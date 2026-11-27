import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import type { ChapterId } from '../config/movement';
import { CHAPTER_ORDER, setActiveChapter, stage } from '../state/stage';

gsap.registerPlugin(ScrollTrigger);

let activeLenis: Lenis | null = null;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function setScrollLocked(locked: boolean): void {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = locked ? 'hidden' : '';
  }
  if (!activeLenis) return;
  if (locked) {
    activeLenis.stop();
  } else {
    activeLenis.start();
  }
}

export function scrollToChapterSection(id: ChapterId): void {
  const el = document.getElementById(id);
  if (!el) return;

  if (activeLenis && !prefersReducedMotion()) {
    activeLenis.scrollTo(el, { duration: 1.15 });
  } else {
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }
  setActiveChapter(id);
}

/**
 * Initializes Lenis smooth scroll + one master GSAP ScrollTrigger timeline
 * writing directly into the mutable stage object (zero React state updates per frame).
 */
export function initScrollEngine(mainElement: HTMLElement): () => void {
  const reduced = prefersReducedMotion();

  if (reduced) {
    const sections = CHAPTER_ORDER.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id as ChapterId;
            const idx = CHAPTER_ORDER.indexOf(id);
            if (idx !== -1) {
              stage.progress = idx / (CHAPTER_ORDER.length - 1);
              stage.explode = id === 'anatomy' ? 1 : 0;
              setActiveChapter(id);
            }
          }
        }
      },
      { threshold: 0.45 },
    );
    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }

  const lenis = new Lenis({
    duration: 1.15,
    easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    touchMultiplier: 1.2,
  });
  activeLenis = lenis;

  const onLenisScroll = () => {
    ScrollTrigger.update();
  };
  lenis.on('scroll', onLenisScroll);

  const onTick = (time: number) => {
    lenis.raf(time * 1000);
  };
  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);

  const ctx = gsap.context(() => {
    const proxy = { progress: 0, explode: 0 };

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: mainElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.65,
        onUpdate: (self) => {
          const p = self.progress;
          stage.progress = p;

          // Determine active chapter label only when crossing chapter boundaries
          const segmentCount = CHAPTER_ORDER.length - 1;
          const idx = Math.min(
            CHAPTER_ORDER.length - 1,
            Math.max(0, Math.round(p * segmentCount)),
          );
          const nextChapter = CHAPTER_ORDER[idx];
          if (stage.chapter !== nextChapter) {
            if (
              nextChapter !== 'commission' &&
              stage.commissionActive &&
              !stage.commissionPlaying &&
              !stage.drawerOpen
            ) {
              stage.commissionActive = false;
            }
            setActiveChapter(nextChapter);
          }
        },
      },
    });

    // Named chapter labels along normalized 0..1 master scrub
    tl.addLabel('genesis', 0.0)
      .to(proxy, { explode: 0, duration: 0.1, ease: 'none' }, 0.0)
      // Ramp explode 0 -> 1 entering Anatomy (progress 0.10 -> 0.24)
      .to(
        proxy,
        {
          explode: 1,
          duration: 0.14,
          ease: 'power2.inOut',
          onUpdate: () => {
            stage.explode = proxy.explode;
          },
        },
        0.1,
      )
      .addLabel('anatomy', 0.25)
      // Hold full separation across Anatomy (0.24 -> 0.34), then collapse entering Cadence
      .to(
        proxy,
        {
          explode: 0,
          duration: 0.14,
          ease: 'power2.inOut',
          onUpdate: () => {
            stage.explode = proxy.explode;
          },
        },
        0.34,
      )
      .addLabel('cadence', 0.5)
      .addLabel('metallurgy', 0.75)
      .addLabel('commission', 1.0)
      // Ensure timeline spans full 0..1
      .to(proxy, { progress: 1, duration: 1.0, ease: 'none' }, 0);
  }, mainElement);

  return () => {
    ctx.revert();
    gsap.ticker.remove(onTick);
    lenis.off('scroll', onLenisScroll);
    lenis.destroy();
    if (activeLenis === lenis) {
      activeLenis = null;
    }
  };
}
