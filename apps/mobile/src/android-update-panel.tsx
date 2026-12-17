import { ReleaseNotes } from './release-notes';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, RefreshCw } from 'lucide-react';
import { checkForAndroidUpdate, getInstalledVersion, getLastAndroidUpdateCheck, isTrustedAndroidApk, type AndroidUpdateInfo } from './app-updater';
import { androidUpdaterAvailable, cancelAndroidUpdate, downloadAndroidUpdate, installAndroidUpdate, listenForUpdateProgress, openAndroidReleasePage } from './native-updater';

export function AndroidUpdatePanel() {
  const nativeAvailable = androidUpdaterAvailable();
  const cachedCheck = nativeAvailable ? getLastAndroidUpdateCheck() : null;
  const [currentVersion, setCurrentVersion] = useState(cachedCheck?.currentVersion ?? '…');
  const [update, setUpdate] = useState<AndroidUpdateInfo | null>(cachedCheck);
  const [checking, setChecking] = useState(nativeAvailable && !cachedCheck);
  const [progress, setProgress] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [verifiedApkReady, setVerifiedApkReady] = useState(false);
  const [message, setMessage] = useState(cachedCheck && !cachedCheck.hasUpdate ? cachedCheck.releaseFound ? 'No newer version is available.' : 'No Android update is available yet.' : '');
  const [error, setError] = useState('');
  const downloadActive = useRef(false);

  useEffect(() => {
    if (!nativeAvailable) return;
    let active = true;
    let unlisten: (() => void) | undefined;
    void listenForUpdateProgress(({ downloaded, total }) => {
      if (active && total > 0) setProgress(Math.min(99, Math.floor(downloaded * 100 / total)));
    }).then((listener) => {
      const stop = () => { void listener.unregister(); };
      if (active) unlisten = stop; else stop();
    }).catch(() => {});
    void (async () => {
      const version = await getInstalledVersion();
      if (!active) return;
      setCurrentVersion(version);
      if (cachedCheck?.currentVersion === version) { setChecking(false); return; }
      try {
        const result = await checkForAndroidUpdate(version);
        if (!active) return;
        setUpdate(result);
        setMessage(result.hasUpdate ? '' : result.releaseFound ? 'No newer version is available.' : 'No Android update is available yet.');
      } catch {
        if (active) setError('Could not check for updates. Check your connection and try again.');
      } finally { if (active) setChecking(false); }
    })();
    return () => {
      active = false;
      unlisten?.();
      if (downloadActive.current) void cancelAndroidUpdate().catch(() => {});
    };
  }, []);

  const checkAgain = async () => {
    if (!nativeAvailable) return;
    setChecking(true);
    setError('');
    setMessage('');
    try {
      const version = await getInstalledVersion();
      setCurrentVersion(version);
      const result = await checkForAndroidUpdate(version);
      setUpdate(result);
      setVerifiedApkReady(false);
      setMessage(result.hasUpdate ? '' : result.releaseFound ? 'No newer version is available.' : 'No Android update is available yet.');
    } catch {
      setError('Could not check for updates. Check your connection and try again.');
    } finally { setChecking(false); }
  };

  const startDownloadOrInstall = async () => {
    if (!update || !isTrustedAndroidApk(update)) {
      setError('A verified update is not available yet. Try again later.');
      return;
    }
    setError('');
    setMessage('');
    try {
      if (!verifiedApkReady) {
        downloadActive.current = true;
        setProgress(0);
        const result = await downloadAndroidUpdate({ version: update.latestVersion, url: update.apkUrl!, digest: update.apkDigest!, size: update.apkSize! });
        if (result.cancelled) return;
        setVerifiedApkReady(true);
        setProgress(100);
        setMessage('Update downloaded and verified.');
      }
      setInstalling(true);
      const result = await installAndroidUpdate({ version: update.latestVersion, digest: update.apkDigest!, size: update.apkSize! });
      setMessage(result.permissionRequired
        ? 'Allow IslamicLib to install unknown apps in Android settings, then return and tap Install update again.'
        : 'The Android installer opened. Confirm its prompt to finish updating.');
    } catch {
      setError('The update could not be downloaded or installed. Please try again.');
    } finally {
      downloadActive.current = false;
      setProgress(null);
      setCancelling(false);
      setInstalling(false);
    }
  };

  const cancelDownload = async () => {
    setCancelling(true);
    try { await cancelAndroidUpdate(); }
    catch { setError('The download could not be cancelled. Please try again.'); setCancelling(false); }
  };

  const canInstall = Boolean(update?.hasUpdate && isTrustedAndroidApk(update));
  return <section className="settings-card android-update-card">
    <p className="eyebrow">ISLAMICLIB FOR ANDROID</p>
    <h2>About &amp; updates</h2>
    <p className="footnote">Check for a newer version and install verified updates from here.</p>
    <div className="settings-status android-update-status">
      <span className="destination-icon">{update && !update.hasUpdate ? <CheckCircle2 size={18}/> : <Download size={18}/>}</span>
      <span><strong>{!nativeAvailable ? 'Android app required' : checking ? 'Checking for updates…' : update?.hasUpdate ? 'Update available' : 'Installed version'}{nativeAvailable && !checking && <> · v{update?.hasUpdate ? update.latestVersion : currentVersion}</>}</strong>
        <small>{!nativeAvailable ? 'Update checks are unavailable in this browser preview.' : update?.hasUpdate ? `Installed v${currentVersion}${update.publishedAt ? ` · Released ${new Date(update.publishedAt).toLocaleDateString()}` : ''}` : checking ? 'Checking for the latest version.' : update?.releaseFound ? `Latest version checked · ${update.tagName}` : update ? 'No Android update is available yet.' : 'Check for updates to see if a new version is available.'}</small>
      </span>
    </div>

    {update?.hasUpdate && !canInstall && <p className="footnote">A verified update is not available yet. Try again later.</p>}
    {progress !== null && <div className="update-progress" role="status"><span>Downloading update <b>{progress}%</b></span><progress max={100} value={progress}/></div>}
    {message && (update?.hasUpdate || progress !== null || installing || verifiedApkReady) && <p className="update-message" role="status">{message}</p>}
    {error && <p className="empty" role="alert">{error}</p>}
    <div className="settings-update-actions">
      <button className="text-button" type="button" onClick={() => void checkAgain()} disabled={!nativeAvailable || checking || progress !== null || installing}><RefreshCw size={15} className={checking ? 'spin' : ''}/>{checking ? 'Checking…' : 'Check for updates'}</button>
      {update?.hasUpdate && canInstall && androidUpdaterAvailable() && (progress !== null
        ? <button className="text-button" type="button" onClick={() => void cancelDownload()} disabled={cancelling}>{cancelling ? 'Cancelling…' : 'Cancel download'}</button>
        : <button className="primary" type="button" onClick={() => void startDownloadOrInstall()} disabled={installing}>{installing ? 'Opening Android installer…' : verifiedApkReady ? 'Install update' : 'Download and install'}</button>)}
    </div>
    {update?.notes && <details className="update-release-notes"><summary>What’s new in <span>{update.tagName}</span></summary><ReleaseNotes notes={update.notes} /></details>}
    {update?.hasUpdate && <p className="footnote update-signing-note">Android will ask before installing. Updates must come from the same source as your current app; update Play Store installs through Google Play.</p>}
    <button className="update-release-link" type="button" disabled={!nativeAvailable} onClick={() => void openAndroidReleasePage().catch(() => setError('Could not open the release page.'))}>Release page</button>
  </section>;
}
