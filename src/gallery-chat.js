import { createGalleryGuide } from './gallery-guide-engine.js';

/** A documented, browser-local conversation. No inference service is used. */
const root = document.querySelector('#gallery-chat-root');

if (root && !root.dataset.guideInitialized) {
  root.dataset.guideInitialized = 'true';
  root.dataset.guideState = 'idle';

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const icon = (kind) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', kind === 'close' ? 'M6 6l12 12M18 6 6 18' : 'M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-7l-5.5 3v-3H5A1.5 1.5 0 0 1 3.5 16V6A1.5 1.5 0 0 1 5 4.5Zm2.5 5h9m-9 4h5.5');
    svg.append(path);
    return svg;
  };
  const safeURL = (value, image = false) => {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value, window.location.origin);
      if (!['http:', 'https:'].includes(url.protocol)) return null;
      if (image && (url.origin !== window.location.origin || !url.pathname.startsWith('/assets/'))) return null;
      return url;
    } catch { return null; }
  };
  const link = (value, label, className) => {
    const url = safeURL(value);
    if (!url) return null;
    const anchor = element('a', className, label);
    anchor.href = url.origin === window.location.origin ? url.pathname + url.search + url.hash : url.href;
    if (url.origin !== window.location.origin) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      const description = element('span', 'gallery-chat-sr', ' (nouvel onglet)');
      anchor.append(description);
    }
    return anchor;
  };

  const launcher = element('button', 'gallery-chat-launcher');
  launcher.type = 'button';
  launcher.setAttribute('aria-label', 'Ouvrir le guide de galerie');
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-controls', 'gallery-chat-dialog');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.append(icon('chat'), element('span', '', 'Le guide de galerie'));

  const dialog = element('dialog', 'gallery-chat-dialog');
  dialog.id = 'gallery-chat-dialog';
  dialog.setAttribute('aria-labelledby', 'gallery-chat-title');
  dialog.setAttribute('aria-describedby', 'gallery-chat-description');

  const header = element('header', 'gallery-chat-header');
  const heading = element('div', 'gallery-chat-heading');
  const signature = element('p', 'gallery-chat-signature', 'Patricia Lustre');
  const title = element('h2', '', 'Prenons le temps.');
  title.id = 'gallery-chat-title';
  const subtitle = element('p', 'gallery-chat-subtitle', 'Une visite au fil des œuvres');
  subtitle.id = 'gallery-chat-description';
  heading.append(signature, title, subtitle);
  const closeButton = element('button', 'gallery-chat-close');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Fermer le guide de galerie');
  closeButton.title = 'Fermer';
  closeButton.append(icon('close'));
  const resetButton = element('button', 'gallery-chat-reset', 'Nouvelle conversation');
  resetButton.type = 'button';
  resetButton.disabled = true;
  const contextLink = element('a', 'gallery-chat-context');
  contextLink.hidden = true;
  contextLink.setAttribute('aria-label', 'Revenir à l’œuvre regardée');
  header.append(heading, closeButton, contextLink, resetButton);

  const log = element('div', 'gallery-chat-log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', 'Conversation avec le guide de galerie');
  log.setAttribute('aria-live', 'polite');
  log.setAttribute('aria-relevant', 'additions');
  log.setAttribute('aria-atomic', 'false');
  log.tabIndex = 0;

  const composer = element('form', 'gallery-chat-composer');
  composer.noValidate = true;
  const label = element('label', 'gallery-chat-sr', 'Votre question au guide de galerie');
  label.htmlFor = 'gallery-chat-input';
  const input = element('textarea', 'gallery-chat-input');
  input.id = 'gallery-chat-input';
  input.name = 'question';
  input.placeholder = 'Que souhaitez-vous découvrir ?';
  input.rows = 2;
  input.maxLength = 600;
  input.setAttribute('aria-describedby', 'gallery-chat-input-help gallery-chat-validation');
  input.setAttribute('autocomplete', 'off');
  input.disabled = true;
  const controls = element('div', 'gallery-chat-composer-controls');
  const privacy = element('p', 'gallery-chat-privacy', 'Réponses rédigées · échanges dans cet onglet.');
  privacy.id = 'gallery-chat-input-help';
  const send = element('button', 'gallery-chat-send', 'Envoyer');
  send.type = 'submit';
  send.disabled = true;
  controls.append(privacy, send);
  const validation = element('p', 'gallery-chat-validation');
  validation.id = 'gallery-chat-validation';
  validation.setAttribute('role', 'status');
  validation.hidden = true;
  composer.append(label, input, validation, controls);
  dialog.append(header, log, composer);
  root.append(launcher, dialog);

  let guide = null;
  let loading = null;
  let busy = false;
  let returnFocus = launcher;
  let conversationCount = 0;
  let requestedArtwork = document.body.dataset.artworkSlug || null;

  const updateContext = () => {
    const work = guide?.context();
    contextLink.replaceChildren();
    contextLink.hidden = !work;
    if (!work) { delete root.dataset.guideArtwork; return; }
    const url = safeURL(work.url);
    if (!url) { contextLink.hidden = true; return; }
    root.dataset.guideArtwork = work.slug;
    contextLink.href = url.pathname;
    contextLink.setAttribute('aria-label', `Voir la fiche de ${work.title}`);
    const picture = safeURL(work.image, true);
    if (picture) {
      const img = element('img');
      img.src = picture.pathname;
      img.alt = '';
      img.width = 48;
      img.height = 48;
      img.decoding = 'async';
      contextLink.append(img);
    }
    const info = element('span');
    info.append(element('span', 'gallery-chat-context-label', 'L’œuvre regardée'),element('strong', '', work.title),element('span', 'gallery-chat-context-format', work.dimensions));
    contextLink.append(info);
  };

  const reducedMotion = () => document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollToMessage = (message) => {
    if (!dialog.open) return;
    // The newest answer starts in view; long replies remain readable from the top.
    const offset = message.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop - 22;
    log.scrollTo({ top: Math.max(0, offset), behavior: reducedMotion() ? 'instant' : 'smooth' });
  };
  const updateInput = () => {
    input.disabled = !guide || busy;
    send.disabled = !guide || busy || !input.value.trim();
    resetButton.disabled = !guide || busy;
    input.style.height = 'auto';
    input.style.height = Math.min(124, Math.max(54, input.scrollHeight)) + 'px';
  };
  const clearValidation = () => {
    validation.textContent = '';
    validation.hidden = true;
    input.removeAttribute('aria-invalid');
  };
  const validate = (message) => {
    validation.textContent = message;
    validation.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    input.focus({ preventScroll: true });
  };
  const hideSuggestions = () => {
    log.querySelectorAll('.gallery-chat-suggestions').forEach(node => { node.hidden = true; });
  };
  const appendMessage = (role) => {
    const message = element('article', `gallery-chat-message gallery-chat-message--${role}`);
    message.setAttribute('aria-label', role === 'user' ? 'Votre question' : 'Réponse du guide');
    message.append(element('p', 'gallery-chat-speaker', role === 'user' ? 'Vous' : 'Le guide de galerie'));
    log.append(message);
    root.dataset.guideMessageCount = String(++conversationCount);
    return message;
  };

  const appendReply = (reply) => {
    if (!reply || !Array.isArray(reply.paragraphs)) throw new Error('Invalid guide reply');
    const message = appendMessage('guide');
    if (typeof reply.id === 'string') message.dataset.replyId = reply.id;
    if (typeof reply.topic === 'string') message.dataset.topic = reply.topic;
    reply.paragraphs.filter(text => typeof text === 'string' && text.trim()).forEach(text => {
      message.append(element('p', 'gallery-chat-paragraph', text));
    });
    if (typeof reply.notice === 'string' && reply.notice.trim()) {
      message.append(element('p', 'gallery-chat-notice', reply.notice));
    }
    updateContext();
    if (Array.isArray(reply.works) && reply.works.length && reply.topic !== 'accueil') {
      const works = element('div', 'gallery-chat-works');
      reply.works.slice(0, 3).forEach(work => {
        const card = link(work.url, '', 'gallery-chat-work');
        if (!card) return;
        const frame = element('span', 'gallery-chat-work-image');
        const url = safeURL(work.image, true);
        if (url) {
          const image = element('img');
          image.src = url.pathname;
          image.alt = typeof work.title === 'string' ? `${work.title}, œuvre de Patricia Lustre` : 'Œuvre de Patricia Lustre';
          image.width = 100;
          image.height = 118;
          image.loading = 'lazy';
          image.decoding = 'async';
          frame.append(image);
        }
        const description = element('span', 'gallery-chat-work-description');
        description.append(element('span', 'gallery-chat-work-title', work.title || 'Découvrir l’œuvre'));
        if (typeof work.dimensions === 'string') description.append(element('span', 'gallery-chat-work-dimensions', work.dimensions));
        if (typeof work.technique === 'string') description.append(element('span', 'gallery-chat-work-technique', work.technique));
        description.append(element('span', 'gallery-chat-work-action', 'Voir l’œuvre'));
        card.append(frame, description);
        works.append(card);
      });
      if (works.childElementCount) message.append(works);
    }
    if (Array.isArray(reply.sources) && reply.sources.length) {
      const sources = element('div', 'gallery-chat-sources');
      sources.append(element('p', 'gallery-chat-section-label', 'Pour aller plus loin'));
      const links = element('div', 'gallery-chat-source-links');
      const seen = new Set();
      reply.sources.slice(0, 5).forEach(source => {
        if (!source || seen.has(source.url)) return;
        const anchor = link(source.url, source.title || 'Lire la page', 'gallery-chat-source');
        if (anchor) { links.append(anchor); seen.add(source.url); }
      });
      if (links.childElementCount) { sources.append(links); message.append(sources); }
    }
    if (Array.isArray(reply.suggestions) && reply.suggestions.length) {
      const suggestions = element('div', 'gallery-chat-suggestions');
      suggestions.setAttribute('role', 'group');
      suggestions.setAttribute('aria-label', 'Poursuivre la conversation');
      suggestions.append(element('p', 'gallery-chat-section-label', 'Poursuivre la visite'));
      const buttons = element('div', 'gallery-chat-suggestion-list');
      reply.suggestions.filter(text => typeof text === 'string' && text.trim()).slice(0, 5).forEach(text => {
        const button = element('button', 'gallery-chat-suggestion', text);
        button.type = 'button';
        button.addEventListener('click', () => sendMessage(text));
        buttons.append(button);
      });
      suggestions.append(buttons);
      message.append(suggestions);
    }
    scrollToMessage(message);
    return message;
  };

  const showLoadError = () => {
    root.dataset.guideState = 'error';
    log.replaceChildren();
    const error = element('div', 'gallery-chat-load-error');
    error.setAttribute('role', 'alert');
    error.append(element('h3', '', 'Le guide est momentanément indisponible.'));
    error.append(element('p', '', 'Vous pouvez réessayer ou contacter Patricia pour poursuivre la visite.'));
    const actions = element('div', 'gallery-chat-error-actions');
    const retry = element('button', 'gallery-chat-retry', 'Réessayer');
    retry.type = 'button';
    retry.addEventListener('click', () => loadGuide());
    actions.append(retry, link('/contact/', 'Contacter Patricia', 'gallery-chat-source'));
    error.append(actions);
    log.append(error);
  };

  const loadGuide = async () => {
    if (guide) return guide;
    if (loading) return loading;
    root.dataset.guideState = 'loading';
    log.setAttribute('aria-busy', 'true');
    const status = element('p', 'gallery-chat-loading', 'Chargement du guide de galerie…');
    status.setAttribute('role', 'status');
    log.replaceChildren(status);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    loading = (async () => {
      try {
        const response = await fetch('/assets/gallery-knowledge.json', { credentials: 'same-origin', signal: controller.signal });
        if (!response.ok) throw new Error('Guide unavailable');
        const data = await response.json();
        const nextGuide = createGalleryGuide(data, { pathname: location.pathname, artworkSlug: requestedArtwork });
        const greeting = nextGuide.greet();
        guide = nextGuide;
        log.replaceChildren();
        conversationCount = 0;
        appendReply(greeting);
        root.dataset.guideState = 'ready';
        return guide;
      } catch {
        guide = null;
        showLoadError();
        return null;
      } finally {
        clearTimeout(timeout);
        loading = null;
        log.removeAttribute('aria-busy');
        updateInput();
      }
    })();
    return loading;
  };

  const sendMessage = async (raw) => {
    if (!guide || busy) return;
    const question = String(raw ?? '').trim();
    if (!question) { validate('Écrivez une question pour commencer.'); return; }
    if (question.length > 600) { validate('Votre question peut contenir jusqu’à 600 caractères.'); return; }
    clearValidation();
    hideSuggestions();
    const user = appendMessage('user');
    user.append(element('p', 'gallery-chat-paragraph', question));
    input.value = '';
    busy = true;
    updateInput();
    try {
      const reply = await guide.ask(question);
      appendReply(reply);
    } catch {
      const message = appendMessage('guide');
      message.append(element('p', 'gallery-chat-paragraph', 'Je n’arrive pas à afficher cette réponse. Vous pouvez reformuler votre question ou commencer une nouvelle conversation.'));
      const contact = link('/contact/', 'Contacter Patricia', 'gallery-chat-source');
      if (contact) message.append(contact);
      scrollToMessage(message);
    } finally {
      busy = false;
      updateInput();
      // Keep the answer visible on touch screens without forcing the keyboard open.
      if (dialog.open && matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    }
  };

  const updateViewport = () => {
    if (!dialog.open || !window.visualViewport) return;
    root.style.setProperty('--gallery-chat-viewport', `${window.visualViewport.height}px`);
    root.style.setProperty('--gallery-chat-top', `${window.visualViewport.offsetTop}px`);
  };
  const syncGuideState = () => {
    const expanded = String(dialog.open);
    document.body.classList.toggle('gallery-chat-open', dialog.open);
    launcher.setAttribute('aria-expanded', expanded);
    document.querySelectorAll('button[data-gallery-chat-open]').forEach(button => {
      button.setAttribute('aria-controls', dialog.id);
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-expanded', expanded);
    });
  };
  const openGuide = async ({ slug, question } = {}) => {
    if (typeof slug === 'string' && slug.length < 180) requestedArtwork = slug;
    if (!dialog.open) {
      returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : launcher;
      dialog.showModal();
      syncGuideState();
      updateViewport();
      closeButton.focus({ preventScroll: true });
    }
    const currentGuide = await loadGuide();
    if (!currentGuide) return;
    if (typeof slug === 'string' && currentGuide.context()?.slug !== slug) {
      const greeting = currentGuide.focusArtwork(slug);
      if (greeting) { hideSuggestions(); appendReply(greeting); }
    }
    updateContext();
    if (typeof question === 'string' && question.trim()) sendMessage(question);
  };
  const closeGuide = () => {
    if (dialog.open) dialog.close();
    // The native close event is queued; reflect the closed state immediately.
    syncGuideState();
  };
  launcher.addEventListener('click', () => openGuide());
  closeButton.addEventListener('click', closeGuide);
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeGuide(); });
  dialog.addEventListener('close', () => {
    syncGuideState();
    const visibleFocus = returnFocus?.isConnected && returnFocus.getClientRects().length && !returnFocus.closest('dialog:not([open])');
    if (visibleFocus) returnFocus.focus({ preventScroll: true });
    else (document.querySelector('main [data-gallery-chat-open]') || document.querySelector('[data-app-tab="guide"]') || launcher).focus({ preventScroll: true });
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeGuide();
  });
  composer.addEventListener('submit', event => { event.preventDefault(); sendMessage(input.value); });
  input.addEventListener('input', () => { clearValidation(); updateInput(); });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      sendMessage(input.value);
    }
  });
  resetButton.addEventListener('click', () => {
    if (!guide || busy) return;
    try {
      const greeting = guide.reset();
      log.replaceChildren();
      conversationCount = 0;
      input.value = '';
      clearValidation();
      appendReply(greeting);
      updateInput();
      closeButton.focus({ preventScroll: true });
    } catch { showLoadError(); guide = null; updateInput(); }
  });
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target.closest('[data-gallery-chat-open]') : null;
    if (!target) return;
    event.preventDefault();
    openGuide({slug:target.dataset.galleryArtwork,question:target.dataset.galleryQuestion});
  });
  window.addEventListener('gallery:guide', event => {
    const detail = event.detail || {};
    openGuide({slug:detail.slug,question:detail.question});
  });

  // The first encounter with the home artwork stays uninterrupted. Explicit
  // guide links and the mobile navigation remain available at every position.
  if (document.body.dataset.page === 'home') {
    const encounter = document.querySelector('[data-encounter], .encounter');
    let queued = false;
    const syncLauncher = () => {
      queued = false;
      const sceneInView = encounter ? encounter.getBoundingClientRect().bottom > 0 : window.scrollY < window.innerHeight;
      launcher.classList.toggle('is-recessed', sceneInView);
    };
    const scheduleLauncher = () => {
      if (!queued) { queued = true; requestAnimationFrame(syncLauncher); }
    };
    window.addEventListener('scroll', scheduleLauncher, {passive:true});
    window.addEventListener('resize', scheduleLauncher);
    window.addEventListener('pageshow', syncLauncher);
    dialog.addEventListener('close', syncLauncher);
    if (encounter && 'ResizeObserver' in window) new ResizeObserver(scheduleLauncher).observe(encounter);
    syncLauncher();
  }
  new MutationObserver(syncGuideState).observe(dialog, {attributes:true,attributeFilter:['open']});
  syncGuideState();
  window.visualViewport?.addEventListener('resize', updateViewport);
  window.visualViewport?.addEventListener('scroll', updateViewport);
}
