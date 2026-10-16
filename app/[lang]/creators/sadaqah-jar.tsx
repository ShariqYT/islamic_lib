import QRCode from "qrcode";
import { ExternalLink, HandHeart, ShieldCheck, Smartphone } from "lucide-react";
import { hasSupport, supportProviderDetails, upiPaymentUri, type CreatorSupport } from "@/lib/creator/support";
import { CopyUpiButton } from "@/app/[lang]/creators/support-dialog";

/** The creator's sadaqah jar: their donation links and UPI, paid directly to them. */
export async function SadaqahJar({ name, support, headingId = "sadaqah-jar-title" }: { name: string; support: CreatorSupport | null | undefined; headingId?: string }) {
  if (!support || !hasSupport(support)) return null;
  const upiUri = support.upiId ? upiPaymentUri(support.upiId, name) : null;
  const qr = upiUri ? await QRCode.toString(upiUri, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1d2142", light: "#ffffff" } }).catch(() => null) : null;
  return (
    <section className="sadaqah-jar" aria-labelledby={headingId}>
      <header className="sadaqah-jar-head">
        <span className="sadaqah-jar-icon" aria-hidden="true"><HandHeart size={22} /></span>
        <div>
          <p className="quran-kicker">Sadaqah jar</p>
          <h2 id={headingId}>Support {name}</h2>
        </div>
      </header>
      <p className="sadaqah-jar-message">{support.message || `Your support helps ${name} keep recording nasheeds.`}</p>
      {support.links.length ? (
        <ul className="sadaqah-jar-links">
          {support.links.map((link) => (
            <li key={`${link.provider}-${link.url}`}>
              <a className="ui-btn ui-btn-secondary" href={link.url} target="_blank" rel="noopener noreferrer nofollow">
                {supportProviderDetails[link.provider]?.label ?? "Donate"} <ExternalLink size={14} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {support.upiId && upiUri ? (
        <div className="sadaqah-jar-upi">
          {qr ? <span className="sadaqah-jar-qr" role="img" aria-label={`UPI QR code for ${support.upiId}`} dangerouslySetInnerHTML={{ __html: qr }} /> : null}
          <div className="sadaqah-jar-upi-copy">
            <strong>Pay with UPI</strong>
            <span>Scan with any UPI app, or tap to open one on your phone.</span>
            <code>{support.upiId}</code>
            <div className="sadaqah-jar-upi-actions">
              <a className="ui-btn ui-btn-sm" href={upiUri}><Smartphone size={14} aria-hidden="true" /> Open UPI app</a>
              <CopyUpiButton upiId={support.upiId} />
            </div>
          </div>
        </div>
      ) : null}
      <p className="sadaqah-jar-note"><ShieldCheck size={14} aria-hidden="true" /> Payments go directly to {name}. NasheedLibrary doesn&apos;t process payments or take a share; links are reviewed with the creator&apos;s profile.</p>
    </section>
  );
}
