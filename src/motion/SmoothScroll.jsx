import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useReducedMotion } from "framer-motion";

export const LenisControlContext = createContext({ stop: () => {}, start: () => {} });

export function useLenisControl() {
  return useContext(LenisControlContext);
}

export default function SmoothScroll({ children }) {
  const location = useLocation();
  const reduced = useReducedMotion();
  const lenisRef = useRef(null);
  const [paused, setPaused] = useState(false);

  const stop = useCallback(() => setPaused(true), []);
  const start = useCallback(() => setPaused(false), []);
  const controls = useMemo(() => ({ stop, start }), [stop, start]);

  useEffect(() => {
    if (reduced) return undefined;

    const lenis = new Lenis({ duration: 1.1, smoothWheel: true, syncTouch: false });
    lenisRef.current = lenis;
    let frame = 0;
    const raf = (time) => {
      lenis.raf(time);
      frame = window.requestAnimationFrame(raf);
    };
    frame = window.requestAnimationFrame(raf);

    const handleAnchor = (event) => {
      const anchor = event.target.closest?.('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute("href");
      const target = hash && document.querySelector(hash);
      if (!target) return;
      event.preventDefault();
      lenis.scrollTo(target);
      window.history.replaceState(null, "", hash);
    };
    document.addEventListener("click", handleAnchor);

    return () => {
      document.removeEventListener("click", handleAnchor);
      window.cancelAnimationFrame(frame);
      lenis.destroy();
      if (lenisRef.current === lenis) lenisRef.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    if (reduced) {
      window.scrollTo(0, 0);
      return;
    }
    lenisRef.current?.scrollTo(0, { immediate: true });
  }, [location.pathname, reduced]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (paused) lenis.stop();
    else lenis.start();
  }, [paused, reduced]);

  return (
    <LenisControlContext.Provider value={controls}>
      {children}
    </LenisControlContext.Provider>
  );
}
