import assert from 'node:assert/strict';
import { createSavedCollection, validSavedSlugs, SAVED_KEY } from '../src/mobile-app.js';

const catalogue = ['vigilance', 'reflets-dhorizon', 'loeil-du-silence'];
const memoryStorage = (initial = null) => {
  let value = initial;
  return { getItem: () => value, setItem: (_key, next) => { value = next; } };
};
const checks = [];
function check(name, fn) { fn(); checks.push(name); console.log(`✓ ${name}`); }

check('Le stockage ne peut ajouter ni faux tableau ni doublon', () => {
  assert.deepEqual(validSavedSlugs(['vigilance', 'unknown', 1, 'vigilance', '<script>'], catalogue), ['vigilance']);
  assert.deepEqual(validSavedSlugs({ vigilance: true }, catalogue), []);
});
check('Un stockage corrompu ne bloque pas la sélection', () => {
  const collection = createSavedCollection({ catalogue, storage: memoryStorage('{broken') });
  assert.deepEqual(collection.all(), []);
  assert.deepEqual(collection.toggle('vigilance'), ['vigilance']);
});
check('Une sélection est relue sur une autre page', () => {
  const storage = memoryStorage();
  const first = createSavedCollection({ catalogue, storage });
  first.toggle('vigilance'); first.toggle('reflets-dhorizon');
  const second = createSavedCollection({ catalogue, storage });
  assert.deepEqual(second.all(), ['vigilance', 'reflets-dhorizon']);
  second.toggle('vigilance');
  first.refresh();
  assert.deepEqual(first.all(), ['reflets-dhorizon']);
});
check('Le refus d’écriture conserve une sélection honnête en mémoire', () => {
  const collection = createSavedCollection({ catalogue, storage: { getItem: () => '["vigilance"]', setItem: () => { throw new Error('blocked'); } } });
  collection.toggle('reflets-dhorizon');
  assert.equal(collection.isPersistent(), false);
  collection.refresh();
  assert.deepEqual(collection.all(), ['vigilance', 'reflets-dhorizon']);
});
check('Le refus de lecture laisse les interactions disponibles', () => {
  const collection = createSavedCollection({ catalogue, storage: { getItem: () => { throw new Error('blocked'); } } });
  collection.toggle('loeil-du-silence');
  assert.equal(collection.isPersistent(), false);
  assert.equal(collection.has('loeil-du-silence'), true);
});
check('Annuler une suppression préserve les nouveaux favoris', () => {
  const collection = createSavedCollection({ catalogue, storage: memoryStorage() });
  collection.toggle('vigilance');
  const previous = collection.all();
  collection.clear();
  collection.toggle('reflets-dhorizon');
  collection.restore(previous);
  assert.deepEqual(collection.all(), ['reflets-dhorizon', 'vigilance']);
});
check('Les modifications d’un autre onglet sont reprises sans entrée arbitraire', () => {
  const storage = memoryStorage('["vigilance"]');
  const collection = createSavedCollection({ catalogue, storage });
  storage.setItem(SAVED_KEY, '["loeil-du-silence","not-a-work"]');
  collection.refresh();
  assert.deepEqual(collection.all(), ['loeil-du-silence']);
  collection.toggle('not-a-work');
  assert.deepEqual(collection.all(), ['loeil-du-silence']);
});
console.log(`${checks.length} contrôles du stockage des favoris réussis.`);
