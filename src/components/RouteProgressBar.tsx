import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * Thin top bar on route changes. No external progress library — location.key
 * drives a one-shot CSS animation; ends after the bar finishes (≈ load paint).
 */
export default function RouteProgressBar() {
  const location = useLocation();
  const skipFirst = useRef(true);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    setActive(true);
  }, [location.key]);

  if (!active) return null;

  return (
    <div
      className="pointer-events-none fixed left-0 right-0 top-0 z-[200] h-0.5 overflow-hidden bg-slate-200/80"
      aria-hidden
    >
      <div
        key={location.key}
        className="route-progress-bar-fill h-full bg-slate-700"
        onAnimationEnd={() => setActive(false)}
      />
    </div>
  );
}
