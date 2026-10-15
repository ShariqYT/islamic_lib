"use client";

import Image from "next/image";
import { useState } from "react";
import { Music2 } from "lucide-react";

export function CatalogArtwork({ src, title, className }: { src?: string | null; title: string; className: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const failed = Boolean(src && failedSource === src);
  return (
    <div className={`catalog-artwork ${className}`} aria-hidden={!src || failed}>
      {src && !failed
        ? <Image className="catalog-artwork-image" src={src} alt={`Cover artwork for ${title}`} width={600} height={600} unoptimized onError={() => setFailedSource(src)} />
        : <Music2 className="catalog-artwork-fallback" aria-hidden="true" strokeWidth={1.6} />}
    </div>
  );
}
