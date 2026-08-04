/**
 * Lazy-mount wrapper — mounts children when near viewport (charts).
 */

import { useEffect, useRef, useState, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  minHeight?: number;
  rootMargin?: string;
};

export default function LazyMount({
  children,
  minHeight = 320,
  rootMargin = "200px 0px",
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  return (
    <div ref={ref} style={{ minHeight: show ? undefined : minHeight }}>
      {show ? (
        children
      ) : (
        <div
          className="ax-exec-card ax-exec-shimmer"
          style={{ height: minHeight }}
          aria-hidden
        />
      )}
    </div>
  );
}
