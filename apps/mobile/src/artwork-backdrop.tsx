import { useEffect, useState } from 'react';
import { catalogArtwork, embeddedArtwork } from './artwork';

type Props = { file?: Blob; url?: string | null; localSource?: string | null; className?: string };

/** Reuses embedded cover art for an ambient player backdrop, including local files. */
export function ArtworkBackdrop({ file, url, localSource, className = '' }: Props) {
  const [source, setSource] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setSource(null);
    if (localSource) setSource(localSource);
    else if (file) {
      void embeddedArtwork(file).then((picture) => {
        if (!active || !picture) return;
        objectUrl = URL.createObjectURL(picture); setSource(objectUrl);
      });
    } else setSource(catalogArtwork(url));
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file, url, localSource]);
  return <div className={`artwork-backdrop ${className}`} aria-hidden="true">
    {source && <img src={source} alt="" />}
  </div>;
}
