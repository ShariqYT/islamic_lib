const stages = ['welcome', 'directory', 'finish'];
let step = 'welcome';
const content = (kind) => {
  if (step === 'directory') {
    const banner = kind === 'msi' ? 'msi-banner' : 'nsis-header';
    return `<div class="inner-banner"><div class="banner-copy"><b>Choose Install Location</b><span>Choose the folder in which to install IslamicLib.</span></div><img src="assets/${banner}.png" alt=""></div><div class="inner-body"><p>Setup will install IslamicLib in the following folder. To install in a different folder, select Browse.</p><b>Destination Folder</b><div class="pathrow"><div class="path">C:\\Program Files\\IslamicLib</div><button class="browse" type="button">Browse…</button></div><p style="margin-top:20px;color:#777">Select Next to continue.</p></div>`;
  }
  const art = kind === 'msi' ? 'msi-art' : 'nsis-art';
  if (step === 'finish') return `<div class="visual-welcome"><div class="${art}"></div><div class="wizard-copy"><h4>Completing the IslamicLib Setup Wizard</h4><p>IslamicLib has been installed on your computer.</p><p>Select Finish to close this wizard.</p><p class="finish-check">☑ &nbsp; Launch IslamicLib</p></div></div>`;
  return `<div class="visual-welcome"><div class="${art}"></div><div class="wizard-copy"><h4>Welcome to the IslamicLib Setup Wizard</h4><p>This wizard will guide you through the installation of IslamicLib.</p><p>It is recommended that you close other applications before continuing.</p><p>Click Next to continue.</p></div></div>`;
};
function render() {
  document.querySelectorAll('.steps button').forEach(b => { b.classList.toggle('active', b.dataset.step === step); b.setAttribute('aria-pressed', String(b.dataset.step === step)); });
  document.querySelectorAll('.wizard').forEach(w => {
    const panel = w.querySelector('.wizard-content');
    panel.innerHTML = content(w.dataset.kind);
    panel.classList.remove('step-enter');
    void panel.offsetWidth; // restart the small transition when changing steps
    panel.classList.add('step-enter');
    w.querySelector('.back').disabled = step === 'welcome';
    w.querySelector('.next').textContent = step === 'finish' ? 'Finish' : 'Next >';
    w.querySelector('.back').onclick = () => { step = stages[Math.max(0, stages.indexOf(step) - 1)]; render(); };
    w.querySelector('.next').onclick = () => { step = stages[Math.min(2, stages.indexOf(step) + 1)]; render(); };
    w.querySelector('.cancel').onclick = () => { step = 'welcome'; render(); };
  });
}
document.querySelectorAll('.steps button').forEach(b => b.addEventListener('click', () => { step = b.dataset.step; render(); }));
render();
