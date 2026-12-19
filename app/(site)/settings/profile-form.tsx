"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, LoaderCircle, Trash2 } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { UserAvatar } from "@/app/ui/user-avatar";
import { maxProfileAvatarBytes } from "@/lib/validation/account-avatar";
import { squareCrop } from "@/lib/images/square-crop";

type FormStatus = { kind: "error" | "success"; message: string } | null;
const allowedPhotoTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function ProfileForm({ initialName, initialAvatarUrl }: { initialName: string; initialAvatarUrl?: string | null }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [savedName, setSavedName] = useState(initialName);
  const [name, setName] = useState(initialName);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl ?? null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [horizontal, setHorizontal] = useState(50);
  const [vertical, setVertical] = useState(50);
  const cropImage = useRef<HTMLImageElement>(null);
  const [pending, setPending] = useState(false);
  const [avatarPending, setAvatarPending] = useState(false);
  const [error, setError] = useState("");
  const [photoStatus, setPhotoStatus] = useState<FormStatus>(null);
  const unchanged = name.trim() === savedName.trim();

  useEffect(() => () => {
    if (avatarPreview?.startsWith("blob:")) URL.revokeObjectURL(avatarPreview);
  }, [avatarPreview]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const result: { name?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update your profile.");
      const next = result.name ?? name.trim();
      setName(next);
      setSavedName(next);
      showToast("Display name updated", "success", { description: next });
      window.dispatchEvent(new Event("islamiclib:session-changed"));
      router.refresh();
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Could not update your profile.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending(false);
    }
  }

  async function uploadAvatar(file: File) {
    setAvatarPending(true);
    setPhotoStatus(null);
    try {
      const prepareResponse = await fetch("/api/account/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "prepare", contentType: file.type, sizeBytes: file.size }),
      });
      const prepared = await prepareResponse.json() as { uploadUrl?: string; objectKey?: string; error?: string };
      if (!prepareResponse.ok || !prepared.uploadUrl || !prepared.objectKey) {
        throw new Error(prepared.error ?? "Could not prepare the photo upload.");
      }

      const uploadResponse = await fetch(prepared.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!uploadResponse.ok) throw new Error("The photo could not be uploaded. Please try again.");

      const completeResponse = await fetch("/api/account/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete", objectKey: prepared.objectKey, contentType: file.type, sizeBytes: file.size }),
      });
      const completed = await completeResponse.json() as { avatarUrl?: string | null; error?: string };
      if (!completeResponse.ok) throw new Error(completed.error ?? "Could not save your profile photo.");

      setAvatarUrl(completed.avatarUrl ?? null);
      setAvatarPreview(null);
      setPhotoStatus({ kind: "success", message: "Profile photo updated." });
      showToast("Profile photo updated", "success");
      window.dispatchEvent(new Event("islamiclib:session-changed"));
      router.refresh();
    } catch (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : "Could not update your profile photo.";
      setAvatarPreview(null);
      setPhotoStatus({ kind: "error", message });
      showToast(message, "error");
    } finally {
      setAvatarPending(false);
    }
  }

  function onPhotoSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!allowedPhotoTypes.has(file.type)) {
      const message = "Choose a JPEG, PNG, or WebP image.";
      setPhotoStatus({ kind: "error", message });
      showToast(message, "error");
      return;
    }
    if (file.size > maxProfileAvatarBytes || file.size < 8) {
      const message = "Choose a photo up to 3 MB.";
      setPhotoStatus({ kind: "error", message });
      showToast(message, "error");
      return;
    }
    setAvatarPreview(URL.createObjectURL(file));
    setCropFile(file);
    setImageSize(null);
    setZoom(1); setHorizontal(50); setVertical(50);
    setPhotoStatus(null);
  }


  async function confirmAvatarCrop() {
    const image = cropImage.current;
    if (!image || !imageSize || !cropFile || avatarPending) return;
    setAvatarPending(true);
    try {
      const crop = squareCrop(imageSize.width, imageSize.height, zoom, horizontal, vertical);
      const canvas = document.createElement("canvas");
      canvas.width = 512; canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image editing is not available in this browser.");
      context.fillStyle = "#ffffff"; context.fillRect(0, 0, 512, 512);
      context.drawImage(image, crop.x, crop.y, crop.side, crop.side, 0, 0, 512, 512);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob || blob.size > maxProfileAvatarBytes) throw new Error("Could not prepare the photo. Please choose another image.");
      setCropFile(null);
      await uploadAvatar(new File([blob], "avatar.jpg", { type: "image/jpeg" }));
    } catch (cropError) {
      setPhotoStatus({ kind: "error", message: cropError instanceof Error ? cropError.message : "Could not prepare this photo." });
    } finally {
      setAvatarPending(false);
    }
  }

  async function removeAvatar() {
    setAvatarPending(true);
    setPhotoStatus(null);
    try {
      const response = await fetch("/api/account/avatar", { method: "DELETE" });
      const result = await response.json() as { avatarUrl?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not remove your profile photo.");
      setAvatarUrl(null);
      setAvatarPreview(null);
      setPhotoStatus({ kind: "success", message: "Profile photo removed." });
      showToast("Profile photo removed", "success");
      window.dispatchEvent(new Event("islamiclib:session-changed"));
      router.refresh();
    } catch (removeError) {
      const message = removeError instanceof Error ? removeError.message : "Could not remove your profile photo.";
      setPhotoStatus({ kind: "error", message });
      showToast(message, "error");
    } finally {
      setAvatarPending(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={(event) => void submit(event)}>
      <div className="profile-avatar-editor">
        <UserAvatar size="xl" src={cropFile ? avatarUrl : avatarPreview ?? avatarUrl} name={name} />
        <div className="profile-avatar-tools">
          <strong className="profile-avatar-title">Profile photo</strong>
          <p>Shown in your account menu and settings. JPEG, PNG, or WebP, up to 3 MB.</p>
          <input ref={fileInput} id="account-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPhotoSelected} />
          <div className="profile-avatar-actions">
            <button className="ui-btn ui-btn-secondary" type="button" disabled={avatarPending} onClick={() => fileInput.current?.click()}>
              {avatarPending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Camera size={15} aria-hidden="true" />}
              {avatarPending ? "Uploading…" : "Choose photo"}
            </button>
            {avatarUrl ? <button className="ui-btn ui-btn-ghost" type="button" disabled={avatarPending} onClick={() => void removeAvatar()}><Trash2 size={15} aria-hidden="true" /> Remove</button> : null}
          </div>
          {photoStatus ? <p className={`form-message form-${photoStatus.kind}`} role={photoStatus.kind === "error" ? "alert" : "status"}>{photoStatus.message}</p> : null}
        </div>
      </div>
      {cropFile && avatarPreview ? <section className="profile-crop" aria-label="Position profile photo">
        <div><strong>Position your photo</strong><p className="ui-hint">Adjust the framing before uploading. The circle shows how it will appear.</p></div>
        <div className="profile-crop-preview" aria-label="Profile photo preview">
          {(() => {
            const crop = imageSize ? squareCrop(imageSize.width, imageSize.height, zoom, horizontal, vertical) : null;
            return <img ref={cropImage} src={avatarPreview} alt="" onLoad={(event) => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} onError={() => setPhotoStatus({ kind: "error", message: "This photo could not be opened." })} style={crop && imageSize ? { width: `${imageSize.width / crop.side * 100}%`, height: `${imageSize.height / crop.side * 100}%`, left: `${-crop.x / crop.side * 100}%`, top: `${-crop.y / crop.side * 100}%` } : { visibility: "hidden" }} />;
          })()}
        </div>
        <div className="profile-crop-controls">
          <label>Zoom <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(event) => setZoom(Number(event.currentTarget.value))} /></label>
          <label>Horizontal position <input type="range" min="0" max="100" value={horizontal} onChange={(event) => setHorizontal(Number(event.currentTarget.value))} /></label>
          <label>Vertical position <input type="range" min="0" max="100" value={vertical} onChange={(event) => setVertical(Number(event.currentTarget.value))} /></label>
        </div>
        <div className="profile-avatar-actions"><button type="button" className="ui-btn" disabled={!imageSize || avatarPending} onClick={() => void confirmAvatarCrop()}>Save photo</button><button type="button" className="ui-btn ui-btn-ghost" disabled={avatarPending} onClick={() => { setCropFile(null); setAvatarPreview(null); setPhotoStatus(null); }}>Cancel</button></div>
      </section> : null}
      <div className="ui-field">
        <label className="ui-label" htmlFor="account-name">Display name <small>{name.length} / 100</small></label>
        <input id="account-name" className="ui-input" name="name" type="text" autoComplete="name" minLength={2} maxLength={100} required value={name} onChange={(event) => setName(event.currentTarget.value)} />
        <p className="ui-hint">Shown on your playlists, submissions, and creator profile.</p>
      </div>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <div className="settings-form-actions">
        <button className="ui-btn" type="submit" disabled={pending || unchanged}>
          {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />} {pending ? "Saving…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
