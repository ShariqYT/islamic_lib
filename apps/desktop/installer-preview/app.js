// Visual approximation based on the supplied Windows screenshots; these
// buttons simulate wizard navigation and never install or modify anything.
const stages = ['welcome', 'directory', 'ready', 'finish'];
let step = 'welcome';
const banner = (kind, title, subtitle = '') => kind === 'msi'
  ? `<div class="reference-banner msi-banner"><b>${title}</b>${subtitle ? `<span>${subtitle}</span>` : ''}</div>`
  : `<div class="reference-banner nsis-banner"><div><b>${title}</b><span>${subtitle}</span></div><img src="assets/nsis-header.png" alt=""></div>`;
const content = (kind) => {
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
    back.disabled = step === 'welcome' || step === 'finish' || (kind === 'nsis' && step === 'ready');
    back.style.visibility = kind === 'nsis' && step === 'welcome' ? 'hidden' : 'visible';
    cancel.disabled = step === 'finish' || (kind === 'nsis' && step === 'ready');
    next.textContent = step === 'finish' ? 'Finish' : kind === 'msi' ? (step === 'ready' ? '🛡 Install' : 'Next') : 'Next >';
    back.onclick = () => { step = stages[Math.max(0, stages.indexOf(step) - 1)]; render(); };
    next.onclick = () => { step = stages[Math.min(3, stages.indexOf(step) + 1)]; render(); };
    cancel.onclick = () => { step = 'welcome'; render(); };
  });
}
document.querySelectorAll('.steps button').forEach(b => b.addEventListener('click', () => { step = b.dataset.step; render(); }));
render();
