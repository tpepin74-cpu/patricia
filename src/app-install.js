/** Home-screen access is progressive: no fake install state and no offline cache. */
(() => {
  'use strict';

  const sheet = document.querySelector('#app-install-sheet');
  if (!sheet || sheet.dataset.installBound) return;
  sheet.dataset.installBound = 'true';

  const status = sheet.querySelector('[data-app-install-status]');
  const nativeButton = sheet.querySelector('[data-app-install-native]');
  const instructions = sheet.querySelector('[data-app-install-instructions]');
  const closeButton = sheet.querySelector('[data-app-install-close]');
  const standalone = window.matchMedia('(display-mode: standalone)');
  let pendingPrompt = null;
  let installed = false;
  let busy = false;
  let returnFocus = null;

  const inApp = () => standalone.matches || navigator.standalone === true;
  const visible = node => node instanceof HTMLElement && node.isConnected && node.getClientRects().length > 0;
  const menuControl = () => [...document.querySelectorAll('[data-app-menu-open]')].find(visible);

  function render(message = '') {
    const mode = inApp() ? 'standalone' : installed ? 'installed' : busy ? 'pending' : pendingPrompt ? 'available' : 'manual';
    sheet.dataset.installState = mode;
    if (nativeButton) {
      nativeButton.hidden = mode !== 'available' && mode !== 'pending';
      nativeButton.disabled = busy;
      nativeButton.textContent = busy ? 'Ajout en cours…' : 'Ajouter la galerie';
    }
    if (instructions) instructions.hidden = mode === 'standalone' || mode === 'installed';
    if (!status) return;
    status.textContent = message || {
      standalone: 'La galerie est déjà ouverte en application.',
      installed: 'La galerie a été ajoutée. Retrouvez son icône sur votre appareil.',
      pending: 'Terminez l’ajout dans la fenêtre de votre navigateur.',
      available: 'Ajoutez la galerie pour la retrouver depuis votre écran d’accueil.',
      manual: 'Un accès direct à vos œuvres, à vos favoris et au guide de galerie.'
    }[mode];
  }

  function openSheet(trigger) {
    if (sheet.open) return;
    const menu = document.querySelector('#app-menu-sheet');
    returnFocus = trigger?.closest('#app-menu-sheet') ? menuControl() : trigger;
    if (menu?.open) menu.close();
    render();
    sheet.showModal();
    document.body.classList.add('app-install-open');
    closeButton?.focus({ preventScroll: true });
  }

  document.addEventListener('click', event => {
    const trigger = event.target instanceof Element ? event.target.closest('[data-app-install]') : null;
    if (!trigger) return;
    event.preventDefault();
    openSheet(trigger);
  });

  closeButton?.addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', event => {
    if (event.target !== sheet) return;
    const rect = sheet.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) sheet.close();
  });
  sheet.addEventListener('close', () => {
    document.body.classList.remove('app-install-open');
    if (document.querySelector('dialog[open]')) return;
    const target = visible(returnFocus) ? returnFocus : menuControl();
    target?.focus({ preventScroll: true });
  });

  window.addEventListener('beforeinstallprompt', event => {
    if (inApp() || installed) return;
    event.preventDefault();
    pendingPrompt = event;
    render();
  });

  nativeButton?.addEventListener('click', async () => {
    if (!pendingPrompt || busy || inApp()) return;
    const prompt = pendingPrompt;
    pendingPrompt = null; // Each browser-supplied event may be used only once.
    busy = true;
    render();
    try {
      const promptResult = await prompt.prompt();
      const choice = promptResult?.outcome ? promptResult : await prompt.userChoice;
      busy = false;
      if (installed || inApp()) render();
      else if (choice?.outcome === 'accepted') render('L’ajout a été demandé. Retrouvez la galerie sur votre écran d’accueil une fois l’installation terminée.');
      else render('L’ajout n’a pas été effectué. Vous pouvez continuer votre visite ici.');
    } catch {
      busy = false;
      render('L’ajout automatique n’est pas disponible ici. Vous pouvez utiliser le menu de votre navigateur.');
    }
  });

  window.addEventListener('appinstalled', () => {
    installed = true;
    busy = false;
    pendingPrompt = null;
    render();
  });
  standalone.addEventListener?.('change', () => render());
  window.addEventListener('pageshow', () => render());
  render();
})();
