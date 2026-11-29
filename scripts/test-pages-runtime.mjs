import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = relative => readFileSync(new URL(relative, root), 'utf8');
const { origin, basePath } = JSON.parse(read('docs/deployment.json'));
const data = JSON.parse(read('docs/assets/gallery-knowledge.json'));

// Exercise the authored dialogue engine with the same path export as the
// browser bundle, against the actual deployed corpus, without using a browser.
const engineSource = execFileSync('python', ['-c', `
import importlib.util, json
from pathlib import Path
spec=importlib.util.spec_from_file_location('pages_export','scripts/build-github-pages.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
config=json.loads(Path('docs/deployment.json').read_text())
print(module.rewrite_text(Path('src/gallery-guide-engine.js').read_text(),config['origin'],config['basePath'],module.rooted_urls(Path('dist'))))
`], { cwd: root, encoding: 'utf8' });
const { createGalleryGuide } = await import('data:text/javascript;base64,' + Buffer.from(engineSource).toString('base64'));
let replies = 0;
const checkReply = reply => {
  assert(reply && Array.isArray(reply.paragraphs));
  for (const source of reply.sources) assert(source.url.startsWith(basePath), source.url);
  for (const work of reply.works) {
    assert(work.url.startsWith(basePath + 'oeuvres/'), work.url);
    for (const field of ['image', 'thumbnail']) if (work[field]) assert(work[field].startsWith(basePath + 'assets/'), work[field]);
  }
  replies++;
};
for (const work of data.works) {
  const guide = createGalleryGuide(data, { pathname: work.url });
  const greeting = guide.greet();
  assert.equal(greeting.works[0].slug, work.slug, 'The mounted pathname must retain the artwork context');
  checkReply(greeting);
  for (const question of ['Explorer ses détails', 'Le geste de cette œuvre', 'Le contexte de cette œuvre', 'Quel est son prix ?', 'Comment contacter Patricia ?']) checkReply(guide.ask(question));
}
for (const topic of data.topics) for (const question of topic.suggestions || []) checkReply(createGalleryGuide(data).ask(question));
for (const question of ['Où voir les œuvres exposées ?', 'Quelles expositions en 2029 ?', 'Qui êtes-vous ?', 'Commencer une visite guidée', 'Comment choisir une œuvre ?']) checkReply(createGalleryGuide(data).ask(question));
console.log(`✓ Guide sous ${basePath} : ${replies} réponses, contextes des 40 œuvres et liens internes`);

// Test the actual shipped, minified transition bundle via its public events.
const callbacks = new Map();
const image = { style: { removeProperty() {} }, dataset: {}, removeAttribute() {} };
const location = new URL(origin + basePath + 'oeuvres/');
const document = {
  documentElement: { dataset: {} }, body: { dataset: {} },
  querySelector: selector => selector === 'meta[name="site-base-path"]' ? { content: basePath } : null,
  querySelectorAll: () => [],
  addEventListener: (name, callback) => callbacks.set(name, callback),
};
const context = { document, location, URL, matchMedia: () => ({ matches: false }), window: { addEventListener: (name, callback) => callbacks.set(name, callback) } };
vm.runInNewContext(read('docs/assets/art-transitions.js'), context);
const simulate = url => {
  image.style.viewTransitionName = '';
  callbacks.get('pageshow')();
  const link = { href: url, target: '', querySelector: () => image };
  callbacks.get('click')({ target: { closest: () => link }, button: 0 });
  callbacks.get('pageswap')({ viewTransition: { finished: { finally() {} } }, activation: { entry: { url } } });
  return image.style.viewTransitionName;
};
assert.equal(simulate(origin + basePath + 'oeuvres/vigilance/'), 'gallery-artwork');
assert.equal(simulate(origin + '/different-project/oeuvres/vigilance/'), '');
assert.equal(simulate('https://example.org' + basePath + 'oeuvres/vigilance/'), '');
console.log('✓ Bundle de transitions : routes du dépôt acceptées, autre projet et autre origine exclus');

// Stop at the first UI lookup: reaching it proves that the actual viewer
// bundle accepted a prefixed asset after its strict catalogue validation.
const reachedUI = new Error('validated catalogue');
const viewer = read('docs/assets/gallery-viewer.js');
const runViewer = imageURL => vm.runInNewContext(viewer, { document: { querySelector(selector) {
  if (selector === '#gallery-viewer') return { showModal() {}, querySelector() { throw reachedUI; } };
  if (selector === '#gallery-viewer-catalog') return { textContent: JSON.stringify([{ slug: 'vigilance', image: imageURL, width: 1200, height: 1200 }]) };
  return null;
} } });
assert.throws(() => runViewer(basePath + 'assets/artworks/vigilance.webp'), error => error === reachedUI);
assert.doesNotThrow(() => runViewer('/different-project/assets/image.webp'));
assert.doesNotThrow(() => runViewer('https://example.org/image.webp'));
console.log('✓ Bundle de visionneuse : images locales du préfixe acceptées, images étrangères rejetées');

const chat = read('docs/assets/gallery-chat.js');
assert(chat.includes(JSON.stringify(basePath + 'assets/gallery-knowledge.json')));
assert(chat.includes('startsWith(' + JSON.stringify(basePath + 'assets/') + ')'));
console.log('✓ Bundle du guide : fetch du corpus et garde des images sur le préfixe du dépôt');
