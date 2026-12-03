import { useEffect, useState } from "react";

/**
 * A cover picture that tries again when it does not arrive (a bad moment on the network),
 * and shows a plain tile instead of a broken-picture icon if it still cannot load.
 */
export function CoverImage({ src, alt, className }: { src?: string | null; alt: string; className?: string }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setAttempt(0);
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className ?? ""} flex items-center justify-center bg-secondary/60 text-primary/50 text-2xl`}
      >
        ♪
      </div>
    );
  }

  // Retrying with a changed ending makes the browser ask again instead of reusing the failed answer.
  const url = attempt === 0 ? src : `${src}${src.includes("?") ? "&" : "?"}r=${attempt}`;
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => {
        if (attempt >= 3) return setFailed(true);
        window.setTimeout(() => setAttempt((a) => a + 1), 800 * (attempt + 1));
      }}
    />
  );
}
