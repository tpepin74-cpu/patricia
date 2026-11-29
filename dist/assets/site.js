(() => {
  'use strict';
  const $ = (q, root = document) => root.querySelector(q);
  const $$ = (q, root = document) => [...root.querySelectorAll(q)];
  const menuButton = $('.menu-toggle');
  const menu = $('#mobile-menu');
  const closeMenu = () => {
    if (!menuButton || !menu) return;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Ouvrir le menu');
    menu.hidden = true;
    document.body.classList.remove('menu-open');
  };
  menuButton?.addEventListener('click', () => {
    const opening = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(opening));
    menuButton.setAttribute('aria-label', opening ? 'Fermer le menu' : 'Ouvrir le menu');
    menu.hidden = !opening;
    document.body.classList.toggle('menu-open', opening);
    if (opening) $('a', menu)?.focus();
  });
  menu?.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const links = $$('a', menu);
    if (!event.shiftKey && document.activeElement === links.at(-1)) {
      event.preventDefault(); menuButton.focus();
    }
    if (event.shiftKey && document.activeElement === links[0]) {
      event.preventDefault(); menuButton.focus();
    }
  });
  menuButton?.addEventListener('keydown', event => {
    if (menu.hidden || event.key !== 'Tab') return;
    event.preventDefault();
    (event.shiftKey ? $$('a', menu).at(-1) : $('a', menu))?.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu && !menu.hidden) {closeMenu(); menuButton.focus();}
  });
  window.matchMedia('(min-width: 1101px)').addEventListener('change', e => {if(e.matches) closeMenu();});

  const search = $('#art-search');
  if (search) {
    const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’']/g, '');
    const params = new URLSearchParams(location.search);
    let category = ['animal', 'vigne'].includes(params.get('univers')) ? params.get('univers') : 'all';
    search.value = params.get('q') || '';
    const works = $$('.gallery-grid .art-card');
    function filter(updateUrl = true) {
      const query = normalize(search.value.trim());
      let count = 0;
      works.forEach(card => {
        const show = (category === 'all' || category === card.dataset.category) && normalize(card.dataset.title).includes(query);
        card.hidden = !show;
        if (show) count++;
      });
      $$('.filter-button').forEach(button => {
        const selected = button.dataset.filter === category;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
      $('#gallery-count').textContent = `${count} œuvre${count !== 1 ? 's' : ''}`;
      $('#gallery-empty').hidden = count !== 0;
      if (updateUrl) {
        const next = new URLSearchParams();
        if (category !== 'all') next.set('univers', category);
        if (search.value.trim()) next.set('q', search.value.trim());
        history.replaceState(null, '', location.pathname + (next.size ? '?' + next : ''));
      }
    }
    $$('.filter-button').forEach(button => button.addEventListener('click', () => {category = button.dataset.filter;filter();}));
    search.addEventListener('input', () => filter());
    $('#reset-gallery').addEventListener('click', () => {category = 'all';search.value = '';filter();search.focus();});
    filter(false);
  }

  const dialog = $('#art-lightbox');
  const zoom = $('.zoom-trigger');
  if (dialog && zoom) {
    zoom.addEventListener('click', () => {
      const picture = $('img', dialog);
      picture.src = zoom.dataset.image;
      picture.alt = $('img', zoom).alt;
      $('#lightbox-title').textContent = zoom.dataset.title;
      dialog.showModal();
      document.body.classList.add('lightbox-open');
    });
    $('.lightbox-close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {document.body.classList.remove('lightbox-open');zoom.focus();});
    dialog.addEventListener('click', event => {if (event.target === dialog) dialog.close();});
  }

  const form = $('#contact-form');
  if (form) {
    const chosen = new URLSearchParams(location.search).get('oeuvre');
    if (chosen) {
      $('#work').value = chosen.slice(0, 160);
      $('#message').value = `Bonjour Patricia,\n\nJe souhaiterais avoir des renseignements sur l’œuvre « ${chosen.slice(0,160)} », notamment sa disponibilité et son prix.\n\nMerci et belle journée.`;
    }
    let prepared = '';
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const work = String(data.get('work')).trim();
      const subject = String(data.get('subject')) + (work ? ` — ${work}` : '');
      prepared = `${String(data.get('message')).trim()}\n\n${String(data.get('name')).trim()}\nE-mail de réponse : ${String(data.get('email')).trim()}${work ? `\nŒuvre : ${work}` : ''}`;
      $('#mailto-link').href = `mailto:patricialustre39@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(prepared)}`;
      $('#message-preview').textContent = prepared;
      $('#mail-ready').hidden = false;
      $('#mail-ready').focus({preventScroll:true});
      $('#mail-ready').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',block:'nearest'});
    });
    form.addEventListener('input', () => {if (!$('#mail-ready').hidden) $('#mail-ready').hidden = true;});
    $('#copy-message').addEventListener('click', async () => {
      try {await navigator.clipboard.writeText(prepared);toast('Votre message a été copié.');}
      catch {$('#message-preview').parentElement.open = true;toast('Sélectionnez le texte affiché pour le copier.');}
    });
  }

  let toastTimer;
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), 4000);
  }
})();
