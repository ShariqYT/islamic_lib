"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileAudio, ImagePlus, UploadCloud } from "lucide-react";

export function FileDropzone({ id, name, accept, disabled, required, file, kind, onSelect }: {
  id: string; name: string; accept: string; disabled: boolean; required?: boolean;
  file: File | null; kind: "audio" | "artwork"; onSelect: (file: File | null) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return <div className={`file-dropzone${dragging ? " is-dragging" : ""}${file ? " has-file" : ""}`} onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => {
    event.preventDefault(); setDragging(false);
    if (disabled || !event.dataTransfer.files.length || !ref.current) return;
    const list = new DataTransfer(); list.items.add(event.dataTransfer.files[0]); ref.current.files = list.files;
    onSelect(list.files[0]);
  }}>
    <span className="dropzone-icon">{file ? <CheckCircle2 size={26} /> : kind === "audio" ? <FileAudio size={26} /> : <ImagePlus size={26} />}</span>
    <strong>{file ? file.name : kind === "audio" ? "Drop your recording here" : "Give your recording a cover"}</strong>
    <span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · ${disabled ? "File locked for this submission" : "Choose another file to replace it"}` : kind === "audio" ? "or choose a file · MP3, AAC, FLAC, M4A, Ogg, WAV, WebM" : "Optional · JPEG, PNG, WebP"}</span>
    <label className="dropzone-picker" htmlFor={id}><UploadCloud size={15} />{file ? "Change file" : "Choose file"}</label>
    <input ref={ref} id={id} name={name} type="file" accept={accept} disabled={disabled} required={required} onChange={(event) => onSelect(event.currentTarget.files?.[0] ?? null)} />
  </div>;
}
