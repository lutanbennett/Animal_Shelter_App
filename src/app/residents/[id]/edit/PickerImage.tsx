"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";

/**
 * One tile's picture: loads as it is scrolled to, asks once more when it fails, then says so. Keyed by src by the caller.
 * The ref catches a picture that failed before React was listening.
 */
export function PickerImage({ src, alt, failedText }: { src: string; alt: string; failedText: string }) {
  const [tries, setTries] = useState(0);
  if (tries > 1) {
    return (
      <span role="img" aria-label={`${alt}: ${failedText}`} className="flex h-full w-full flex-col items-center justify-center gap-1 p-1 text-center text-[11px] text-danger">
        <ImageOff aria-hidden="true" className="h-6 w-6" />
        {failedText}
      </span>
    );
  }
  const failed = () => setTries((n) => Math.max(n, tries + 1));
  return (
    <img
      key={tries}
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0 && img.getAttribute("src")) failed();
      }}
      src={tries === 0 ? src : `${src}&retry=1`}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={failed}
      className="h-full w-full object-cover transition group-hover:brightness-90"
    />
  );
}
