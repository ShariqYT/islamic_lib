"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** URLs exist only while a preview is mounted and are released on replacement or removal. */
function useLocalUrl(file: File | undefined, enabled: boolean) {
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    if (!file || !enabled) return;
    const url = URL.createObjectURL(file);
    // Creating and revoking the browser resource must be paired in the effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file, enabled]);
  return enabled && preview && preview.file === file ? preview.url : "";
}

function AudioPlayer({ file }: { file: File }) {
  const url = useLocalUrl(file, true);
  return url ? <div><audio controls preload="metadata" src={url} aria-label={`Audio preview for ${file.name}`} /><p className="bulk-help">Preview is local to your browser. Playback depends on your browser’s supported formats.</p></div> : null;
}

export function AudioPreview({ file }: { file: File }) {
  const [open, setOpen] = useState(false);
  return <div className="bulk-audio-preview">
    <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? "Close audio preview" : "Preview audio"}</button>
    {open && <AudioPlayer file={file} />}
  </div>;
}

export function ArtworkPreview({ file }: { file: File }) {
  const url = useLocalUrl(file, true);
  const [loaded, setLoaded] = useState<{ url: string; dimensions: string }>({ url: "", dimensions: "" });
  const [failedUrl, setFailedUrl] = useState("");
  const dimensions = loaded.url === url ? loaded.dimensions : "";
  const failed = !!url && failedUrl === url;
  return <figure className="bulk-artwork-preview">
    {url && !failed ? <Image src={url} alt="Selected cover artwork preview" width={176} height={176} unoptimized onLoad={event => setLoaded({ url, dimensions: `${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight} px` })} onError={() => setFailedUrl(url)} /> : <div className="bulk-artwork-placeholder">{failed ? "Preview unavailable" : "Loading preview…"}</div>}
    <figcaption><strong>Cover preview</strong><span>{file.name}</span><span>{formatSize(file.size)}{dimensions ? ` · ${dimensions}` : ""}</span><small>JPEG, PNG or WebP · up to 5 MB. Square artwork recommended.</small></figcaption>
  </figure>;
}
