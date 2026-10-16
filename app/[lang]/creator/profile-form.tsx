"use client";

import { useState, type FormEvent } from "react";
import { Ban, Globe, HandHeart, Info, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { SelectField } from "@/app/ui/select";
import { maxSupportLinks, supportProviderDetails, supportProviders, type CreatorSupport, type SupportProvider } from "@/lib/creator/support";
import { showToast } from "@/app/ui/toast-viewport";
import { StatusBadge, profileStatusMeta } from "@/app/[lang]/creator/studio-ui";

type CreatorProfile = { displayName: string; biography: string; websiteUrl: string; socialLinks: string[]; support?: CreatorSupport | null; status: "PENDING" | "VERIFIED" | "SUSPENDED" };
const providerOptions = supportProviders.map((provider) => ({ value: provider, label: supportProviderDetails[provider].label }));

export function CreatorProfileForm({ initialProfile, fallbackName }: { initialProfile: CreatorProfile | null; fallbackName?: string }) {
  const [profile, setProfile] = useState(initialProfile);
  const [pending, setPending] = useState(false);
  const [displayName, setDisplayName] = useState(initialProfile?.displayName ?? fallbackName ?? "");
  const [biography, setBiography] = useState(initialProfile?.biography ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(initialProfile?.websiteUrl ?? "");
  const [socialLinks, setSocialLinks] = useState(initialProfile?.socialLinks.join("\n") ?? "");
  const [supportMessage, setSupportMessage] = useState(initialProfile?.support?.message ?? "");
  const [supportLinks, setSupportLinks] = useState<Array<{ provider: SupportProvider; url: string }>>(initialProfile?.support?.links ?? []);
  const [upiId, setUpiId] = useState(initialProfile?.support?.upiId ?? "");
  const [error, setError] = useState("");
  const meta = profileStatusMeta[profile?.status ?? "NONE"] ?? profileStatusMeta.NONE;
  const suspended = profile?.status === "SUSPENDED";
  const disabled = pending || suspended;
  const linkCount = socialLinks.split(/\r?\n/u).map((link) => link.trim()).filter(Boolean).length;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/creator/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          biography,
          websiteUrl,
          socialLinks: socialLinks.split(/\r?\n/u).map((link) => link.trim()).filter(Boolean),
          support: {
            message: supportMessage,
            links: supportLinks.map((link) => ({ provider: link.provider, url: link.url.trim() })).filter((link) => link.url),
            upiId: upiId.trim(),
          },
        }),
      });
      const result = await response.json() as { profile?: CreatorProfile; error?: string };
      if (!response.ok || !result.profile) throw new Error(result.error ?? "Could not save creator profile.");
      const backToReview = profile?.status === "VERIFIED" && result.profile.status === "PENDING";
      setProfile(result.profile);
      showToast(backToReview ? "Profile sent for review" : profile ? "Creator profile saved" : "Profile submitted for verification", "success", {
        description: backToReview ? "It is hidden from the public directory until it is verified again." : undefined,
      });
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Could not save creator profile.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="ui-card ui-card-pad studio-profile-card" aria-labelledby="creator-profile-heading">
      <div className="ui-card-header">
        <div>
          <h2 className="ui-card-title" id="creator-profile-heading">Public profile</h2>
          <p className="ui-card-subtitle">Profiles stay private while they are reviewed. Once verified, your name, biography, links, and approved recordings appear in the creator directory.</p>
        </div>
        <StatusBadge meta={meta} />
      </div>
      {suspended ? (
        <div className="ui-alert" data-tone="danger" role="status"><Ban size={17} aria-hidden="true" /><div><strong>This profile is suspended</strong>It can’t be edited from this page. Contact the library team if you think this is a mistake.</div></div>
      ) : profile?.status === "VERIFIED" ? (
        <div className="ui-alert" role="note"><Info size={17} aria-hidden="true" /><div><strong>Your profile is verified</strong>Changing your name, biography, links or sadaqah jar sends it back for a quick review before it is public again.</div></div>
      ) : null}
      <form className="studio-profile-form" onSubmit={save}>
        <div className="ui-field">
          <label className="ui-label" htmlFor="creator-display-name"><span>Display name</span><small>{displayName.length} / 120</small></label>
          <input id="creator-display-name" className="ui-input" name="displayName" required maxLength={120} value={displayName} onChange={(event) => setDisplayName(event.currentTarget.value)} disabled={disabled} />
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="creator-biography"><span>Biography</span><small>{biography.length.toLocaleString("en")} / 4,000</small></label>
          <textarea id="creator-biography" className="ui-textarea" name="biography" maxLength={4_000} rows={5} value={biography} onChange={(event) => setBiography(event.currentTarget.value)} disabled={disabled} placeholder="Who you are, what you record, and where listeners might know you from." />
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="creator-website"><span>Website</span><small>Optional · HTTPS only</small></label>
          <span className="ui-input-icon">
            <Globe size={16} aria-hidden="true" />
            <input id="creator-website" className="ui-input" name="websiteUrl" type="url" maxLength={500} value={websiteUrl} onChange={(event) => setWebsiteUrl(event.currentTarget.value)} disabled={disabled} placeholder="https://" />
          </span>
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="creator-social"><span>Social and artist links</span><small>{linkCount} / 10 · one HTTPS link per line</small></label>
          <textarea id="creator-social" className="ui-textarea" name="socialLinks" rows={4} value={socialLinks} onChange={(event) => setSocialLinks(event.currentTarget.value)} disabled={disabled} placeholder={"https://instagram.com/your-name\nhttps://youtube.com/@your-channel"} />
        </div>
        <fieldset className="studio-support" disabled={disabled}>
          <legend><HandHeart size={16} aria-hidden="true" /> Sadaqah jar <small>Optional</small></legend>
          <p className="ui-hint">Let listeners support you directly. Payments go to you through the provider — NasheedLibrary never handles the money. Links are reviewed with your profile.</p>
          <div className="ui-field">
            <label className="ui-label" htmlFor="creator-support-message"><span>Message</span><small>{supportMessage.length} / 280</small></label>
            <textarea id="creator-support-message" className="ui-textarea" rows={2} maxLength={280} value={supportMessage} onChange={(event) => setSupportMessage(event.currentTarget.value)} placeholder="Your support helps me record more nasheeds." />
          </div>
          <div className="ui-field">
            <span className="ui-label" id="creator-support-links-label"><span>Donation links</span><small>{supportLinks.length} / {maxSupportLinks} · HTTPS only</small></span>
            <ul className="studio-support-links" aria-labelledby="creator-support-links-label">
              {supportLinks.map((link, index) => (
                <li key={index}>
                  <SelectField aria-label={`Provider for link ${index + 1}`} size="sm" value={link.provider} onValueChange={(value) => setSupportLinks((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, provider: value as SupportProvider } : item))} options={providerOptions} />
                  <input className="ui-input" type="url" maxLength={500} aria-label={`Address for link ${index + 1}`} placeholder={link.provider === "paypal" ? "https://paypal.me/your-name" : link.provider === "kofi" ? "https://ko-fi.com/your-name" : "https://"} value={link.url} onChange={(event) => { const value = event.currentTarget.value; setSupportLinks((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, url: value } : item)); }} />
                  <button className="ui-icon-btn" type="button" aria-label={`Remove link ${index + 1}`} onClick={() => setSupportLinks((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={15} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            {supportLinks.length < maxSupportLinks ? <button className="ui-btn ui-btn-ghost ui-btn-sm studio-support-add" type="button" onClick={() => setSupportLinks((current) => [...current, { provider: "paypal", url: "" }])}><Plus size={14} aria-hidden="true" /> Add a link</button> : null}
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor="creator-upi"><span>UPI ID</span><small>Optional · India</small></label>
            <input id="creator-upi" className="ui-input" maxLength={320} value={upiId} onChange={(event) => setUpiId(event.currentTarget.value)} placeholder="yourname@okaxis" autoComplete="off" spellCheck={false} />
            <p className="ui-hint">Listeners see a QR code and an “Open UPI app” button.</p>
          </div>
        </fieldset>
        {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
        {suspended ? null : (
          <div className="playlist-details-actions">
            <p>{profile ? meta.hint : "Submitting sends your profile to an administrator for verification."}</p>
            <button className="ui-btn" type="submit" disabled={disabled}>
              {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />} {pending ? "Saving…" : profile ? "Save profile" : "Submit for verification"}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
