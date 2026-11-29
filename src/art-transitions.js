// Progressive, same-origin artwork transitions. Browser navigation stays native.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
// The export sets this metadata to the repository's mount path.
const siteBasePath = document.querySelector('meta[name="site-base-path"]')?.content || '/';
const artworkSlug = value => {
  try {
    const url = new URL(value, location.href);
    if (url.origin !== location.origin) return null;
    if (!url.pathname.startsWith(siteBasePath)) return null;
    return /^oeuvres\/([a-z0-9-]+)\/$/.exec(url.pathname.slice(siteBasePath.length))?.[1] || null;
  } catch { return null; }
};
let selected = null;
let incoming = null;
const visibleImage = slug => {
  const candidates = [...document.querySelectorAll(`img[data-artwork-image="${slug}"]`)];
  return candidates.find(img => { const r = img.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }) || null;
};
const clear = () => {
  document.querySelectorAll('[data-gallery-transition]').forEach(img => {
    img.style.removeProperty('view-transition-name');
    img.removeAttribute('data-gallery-transition');
  });
};
const name = img => {
  if (!img || reduced()) return;
  clear();
  img.style.viewTransitionName = 'gallery-artwork';
  img.dataset.galleryTransition = 'true';
};
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || link.target === '_blank' || reduced()) return;
  const slug = artworkSlug(link.href);
  if (!slug) return;
  selected = { slug, image: link.querySelector('img') || document.querySelector(`img[data-artwork-image="${slug}"]`) };
});
window.addEventListener('pageswap', event => {
  if (!event.viewTransition || reduced()) return;
  const destination = event.activation?.entry?.url;
  const targetSlug = destination ? artworkSlug(destination) : selected?.slug;
  const currentSlug = document.body.dataset.artworkSlug;
  if (targetSlug && selected?.slug === targetSlug) name(selected.image);
  else if (currentSlug) name(visibleImage(currentSlug));
  event.viewTransition.finished.finally(clear);
});
window.addEventListener('pagereveal', event => {
  if (!event.viewTransition || reduced()) return;
  const currentSlug = document.body.dataset.artworkSlug;
  const from = window.navigation?.activation?.from?.url;
  incoming = currentSlug || artworkSlug(from);
  if (incoming) name(visibleImage(incoming));
  event.viewTransition.finished.finally(clear);
});
window.addEventListener('pageshow', () => { selected = null; });

// Keep the chosen artwork visible while the visitor prepares their own email.
const context = document.querySelector('[data-contact-work-context]');
if (context) {
  let works = [];
  try { works = JSON.parse(document.getElementById('contact-artwork-catalog')?.textContent || '[]'); } catch { /* Plain form remains usable. */ }
  const field = document.getElementById('work');
  const showContext = () => {
    const value = field?.value.trim();
    const work = works.find(item => item.title === value);
    context.hidden = !work;
    if (!work) return;
    const img = context.querySelector('img');
    img.src = work.thumbnail;
    img.alt = work.title + ', peinture de Patricia Lustre';
    context.querySelector('h3').textContent = work.title;
    context.querySelector('[data-contact-work-format]').textContent = work.dimensions;
    context.querySelector('a').href = '/oeuvres/' + work.slug + '/';
  };
  field?.addEventListener('input', showContext);
  showContext();
}
