import { useEffect, useRef, useState } from 'react';

export function useReveal<T extends HTMLElement = HTMLDivElement>(threshold = 0.01) {
  const ref = useRef<T>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setIsVisible(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (rect.top < vh + 80 && rect.bottom > -80) {
      setIsVisible(true);
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold, rootMargin: '80px 0px 80px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, isVisible };
}

export function useHeroParallax<T extends HTMLElement = HTMLDivElement>(maxOffset = 14) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    let rafId = 0;
    let lastOffset = -1;

    const update = () => {
      rafId = 0;
      const y = Math.min(Math.max(window.scrollY, 0), 640);
      const nextOffset = Math.round(((y / 640) * maxOffset) * 2) / 2;
      if (nextOffset !== lastOffset) {
        lastOffset = nextOffset;
        el.style.transform = nextOffset ? `translate3d(0, ${nextOffset}px, 0)` : '';
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.style.transform = '';
    };
  }, [maxOffset]);

  return ref;
}

let activeScrollRaf = 0;
let activeCleanup: (() => void) | null = null;

export function smoothScrollToTarget(hashOrId: string) {
  if (typeof window === 'undefined') return;

  const cleanId = hashOrId.replace(/^#/, '');
  const headerOffset = window.innerWidth >= 640 ? 72 : 64;
  const targetY =
    !cleanId
      ? 0
      : (() => {
          const el = document.getElementById(cleanId);
          if (!el) return null;
          return Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerOffset);
        })();

  if (targetY === null) return;

  if (activeScrollRaf) {
    window.cancelAnimationFrame(activeScrollRaf);
    activeScrollRaf = 0;
  }
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
    return;
  }

  const startY = window.scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 3) return;

  const duration = Math.min(780, Math.max(380, Math.abs(distance) * 0.32));
  const startTime = performance.now();
  let cancelled = false;

  const cleanup = () => {
    window.removeEventListener('wheel', cancelOnUserInput);
    window.removeEventListener('touchmove', cancelOnUserInput);
    window.removeEventListener('keydown', cancelOnUserInput);
    if (activeCleanup === cleanup) activeCleanup = null;
  };

  const cancelOnUserInput = () => {
    cancelled = true;
    if (activeScrollRaf) {
      window.cancelAnimationFrame(activeScrollRaf);
      activeScrollRaf = 0;
    }
    cleanup();
  };

  activeCleanup = cleanup;
  window.addEventListener('wheel', cancelOnUserInput, { passive: true, once: true });
  window.addEventListener('touchmove', cancelOnUserInput, { passive: true, once: true });
  window.addEventListener('keydown', cancelOnUserInput, { passive: true, once: true });

  const easeInOutQuart = (t: number) =>
    t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;

  const step = (now: number) => {
    if (cancelled) return;
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const eased = easeInOutQuart(progress);
    const nextY = startY + distance * eased;

    window.scrollTo({
      top: nextY,
      left: 0,
      behavior: 'instant' as ScrollBehavior,
    });

    if (progress < 1) {
      activeScrollRaf = window.requestAnimationFrame(step);
    } else {
      activeScrollRaf = 0;
      cleanup();
    }
  };

  activeScrollRaf = window.requestAnimationFrame(step);
}
