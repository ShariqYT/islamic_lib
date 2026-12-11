// Visual approximation based on the supplied Windows screenshots; these
// buttons simulate wizard navigation and never install or modify anything.
const stages = ['welcome', 'directory', 'ready', 'finish'];
let step = 'welcome';
const banner = (kind, title, subtitle = '') => kind === 'msi'
  ? `<div class="reference-banner msi-banner"><b>${title}</b>${subtitle ? `<span>${subtitle}</span>` : ''}</div>`
  : `<div class="reference-banner nsis-banner"><div><b>${title}</b><span>${subtitle}</span></div><img src="assets/nsis-header.png" alt=""></div>`;
const customNsis = () => {
  const number = stages.indexOf(step);
  const rail = `<aside class="concept-rail"><div class="concept-brand"><img src="assets/icon-large.png" alt=""><span>IslamicLib<small>DESKTOP PLAYER</small></span></div><div class="rail-line"></div><div class="rail-steps">${['Welcome','Your preferences','Installation','All set'].map((label, i) => `<div class="rail-step ${i === number ? 'current' : ''} ${i < number ? 'done' : ''}"><span>${i < number ? '✓' : String(i + 1).padStart(2, '0')}</span><div>${label}<small>${['A moment of calm','Make it yours','Getting ready','Ready to listen'][i]}</small></div></div>`).join('')}</div><div class="rail-bottom"><span>✦</span> MADE FOR STILLNESS</div></aside>`;
  let page = '';
  if (step === 'welcome') page = `<span class="concept-kicker"><i></i> A QUIETER SPACE TO LISTEN</span><h4>Welcome to<br><em>IslamicLib.</em></h4><p>Bring your recordings, Qur’an and daily practice together in one thoughtful space.</p><div class="welcome-rule"></div><div class="mini-feature"><span>✦</span><div><b>YOUR LISTENING ROOM</b><small>A calmer place for what matters.</small></div></div>`;
  if (step === 'directory') page = `<span class="concept-kicker"><i></i> INSTALLATION PREFERENCES</span><h4>Make it <em>yours.</em></h4><p>Choose where IslamicLib lives on your device.</p><label class="concept-label" for="concept-path">INSTALL LOCATION</label><div class="concept-path"><input id="concept-path" value="C:\\Users\\user\\AppData\\Local\\IslamicLib" readonly aria-label="Illustrative install path"><button type="button" class="concept-browse" title="Illustrative control">Browse</button></div><label class="concept-check"><input type="checkbox" checked> Create a desktop shortcut</label><small class="concept-help">Your existing files and preferences stay yours.</small>`;
  if (step === 'ready') page = `<span class="concept-kicker"><i></i> INSTALLATION</span><h4>Making space<br><em>for stillness.</em></h4><p>This screen illustrates installation progress. No files are being installed.</p><div class="concept-progress"><div><span>Preparing your listening room</span><b>PREVIEW</b></div><div class="concept-track"><i></i></div><small>Installation progress will be shown here.</small></div>`;
  if (step === 'finish') page = `<span class="concept-kicker"><i></i> ALL SET</span><div class="concept-checkmark">✓</div><h4>Your space is <em>ready.</em></h4><p>IslamicLib is ready to open. Take a breath and settle in.</p><label class="concept-check"><input type="checkbox" checked> Launch IslamicLib</label>`;
  return `<div class="concept-layout">${rail}<div class="concept-page" data-step="${step}">${page}</div></div>`;
};
const content = (kind) => {
  if (kind === 'nsis') return customNsis();
  if (step === 'directory' && kind === 'msi') return `${banner(kind, 'Destination Folder', 'Click Next to install to the default folder or click Change to choose another.')}<div class="reference-body msi-body"><p>Install IslamicLib to:</p><div class="msi-path">C:\\Program Files\\IslamicLib\\</div><button class="browse" type="button">Change…</button></div>`;
  if (step === 'directory') return `${banner(kind, 'Choose Install Location', 'Choose the folder in which to install IslamicLib.')}<div class="reference-body nsis-body"><p>Setup will install IslamicLib in the following folder. To install in a different folder, click Browse and select another folder. Click Next to continue.</p><fieldset><legend>Destination Folder</legend><div class="pathrow"><div class="path">C:\\Users\\user\\AppData\\Local\\IslamicLib</div><button class="browse" type="button">Browse…</button></div></fieldset><p>Space required: shown by Windows<br>Space available: shown by Windows</p></div>`;
  if (step === 'ready' && kind === 'msi') return `${banner(kind, 'Ready to install IslamicLib')}<div class="reference-body msi-ready">Click Install to begin the installation. Click Back to review or change any of your installation settings. Click Cancel to exit the wizard.</div>`;
  if (step === 'ready') return `${banner(kind, 'Installation Complete', 'Setup was completed successfully.')}<div class="reference-body nsis-progress"><p>Completed</p><div class="progress-bar"><span></span></div><button class="browse" type="button">Show details</button></div>`;
  const art = kind === 'msi' ? 'msi-art' : 'nsis-art';
  if (step === 'finish' && kind === 'msi') return `<div class="visual-welcome ${kind}"><div class="${art}"></div><div class="wizard-copy"><h4>Completed the IslamicLib Setup Wizard</h4><p>Click the Finish button to exit the Setup Wizard.</p><label class="finish-check"><input type="checkbox" checked> Launch IslamicLib</label></div></div>`;
  if (step === 'finish') return `<div class="visual-welcome ${kind}"><div class="${art}"></div><div class="wizard-copy"><h4>Completing IslamicLib Setup</h4><p>IslamicLib has been installed on your computer.</p><p>Click Finish to close Setup.</p><label><input type="checkbox" checked> Run IslamicLib</label><label><input type="checkbox" checked> Create desktop shortcut</label></div></div>`;
  if (kind === 'msi') return `<div class="visual-welcome ${kind}"><div class="${art}"></div><div class="wizard-copy"><h4>Welcome to the IslamicLib Setup Wizard</h4><p>The Setup Wizard will install IslamicLib on your computer.<br>Click Next to continue or Cancel to exit the Setup Wizard.</p></div></div>`;
  return `<div class="visual-welcome ${kind}"><div class="${art}"></div><div class="wizard-copy"><h4>Welcome to IslamicLib Setup</h4><p>Setup will guide you through the installation of IslamicLib.</p><p>It is recommended that you close all other applications before starting Setup. This will make it possible to update relevant system files without having to reboot your computer.</p><p>Click Next to continue.</p></div></div>`;
};
function render() {
  document.querySelectorAll('.steps button').forEach(b => { b.classList.toggle('active', b.dataset.step === step); b.setAttribute('aria-pressed', String(b.dataset.step === step)); });
  document.querySelectorAll('.wizard').forEach(w => {
    const kind = w.dataset.kind;
    const panel = w.querySelector('.wizard-content');
    panel.innerHTML = content(kind);
    panel.classList.remove('step-enter');
    void panel.offsetWidth;
    panel.classList.add('step-enter');
    const back = w.querySelector('.back');
    const next = w.querySelector('.next');
    const cancel = w.querySelector('.cancel');
    back.disabled = step === 'welcome' || step === 'finish';
    back.style.visibility = step === 'welcome' ? 'hidden' : 'visible';
    cancel.disabled = step === 'finish';
    next.textContent = step === 'finish' ? 'Finish' : kind === 'msi' ? (step === 'ready' ? '🛡 Install' : 'Next') : step === 'directory' ? 'Install  →' : 'Continue  →';
    back.onclick = () => { step = stages[Math.max(0, stages.indexOf(step) - 1)]; render(); };
    next.onclick = () => { step = stages[Math.min(3, stages.indexOf(step) + 1)]; render(); };
    cancel.onclick = () => { step = 'welcome'; render(); };
  });
}
document.querySelectorAll('.steps button').forEach(b => b.addEventListener('click', () => { step = b.dataset.step; render(); }));
render();
