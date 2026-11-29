import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGalleryGuide } from '../src/gallery-guide-engine.js';

const data=JSON.parse(readFileSync(new URL('../dist/assets/gallery-knowledge.json',import.meta.url),'utf8'));
const expectedPages=JSON.parse(readFileSync(new URL('../research/pages.json',import.meta.url),'utf8')).filter(page=>page.path!=='/404/');
let checks=0;
function check(name,run){run();checks++;console.log(`✓ ${name}`);}
const fresh=()=>createGalleryGuide(data);
const text=reply=>reply.paragraphs.join('\n');

check('Le corpus contient toutes les pages de contenu et les 40 œuvres',()=>{
 assert.deepEqual(data.pages.map(page=>page.url).sort(),expectedPages.map(page=>page.path).sort());assert.equal(data.works.length,40);
 assert(data.pages.some(page=>page.url==='/atelier/'));
 assert.equal(data.works.filter(w=>w.category==='animal').length,28);
 assert.equal(data.works.filter(w=>w.category==='vigne').length,12);
 assert(data.pages.every(p=>p.text.length>20));
});
check('Chaque titre du catalogue est reconnu sans ambiguïté',()=>{
 for(const work of data.works){const reply=fresh().ask(`Parlez-moi de ${work.title}`);assert.equal(reply.topic,'oeuvre',work.title);assert.equal(reply.works[0].slug,work.slug,work.title);}
});
check('Accents, apostrophes et petite faute de frappe sont tolérés',()=>{
 assert.equal(fresh().ask('Parlez-moi de vigillance').works[0].slug,'vigilance');
 assert.equal(fresh().ask("l'oeil du silence").works[0].slug,'loeil-du-silence');
 assert.equal(fresh().ask('coeur de vendange').works[0].slug,'coeur-de-vendange');
});
check('Le contexte du tableau survit à une discussion artistique',()=>{
 const guide=fresh();guide.ask('Vigilance');guide.ask('Pourquoi ce regard ?');
 const reply=guide.ask('Quel est son format ?');assert.equal(reply.topic,'format');
 assert.deepEqual(reply.works.map(w=>w.slug),['vigilance']);assert.match(text(reply),/120 × 120/);
});
check('Le format d’un titre explicitement demandé prime sur le contexte',()=>{
 const guide=fresh();guide.ask('Vigilance');const reply=guide.ask('Quel est le format de Reflets d’horizon ?');
 assert.equal(reply.topic,'format');assert.equal(reply.works[0].slug,'reflets-dhorizon');assert.match(text(reply),/24 × 30/);
});
check('La comparaison respecte les deux titres et leurs formats',()=>{
 const reply=fresh().ask('Comparer Vigilance et Reflets d’horizon');
 assert.equal(reply.topic,'comparaison');assert.deepEqual(reply.works.map(w=>w.slug),['vigilance','reflets-dhorizon']);
 assert.match(text(reply),/120 × 120/);assert.match(text(reply),/24 × 30/);
});
check('Une comparaison peut se poursuivre depuis le tableau discuté',()=>{
 const guide=fresh();guide.ask('Vigilance');const reply=guide.ask('Et avec Reflets d’horizon ?');
 assert.equal(reply.topic,'comparaison');assert.deepEqual(reply.works.map(w=>w.slug),['vigilance','reflets-dhorizon']);
});
check('Le titre donné après une demande de comparaison complète le dialogue',()=>{
 const guide=fresh();guide.ask('Vigilance');guide.ask('Comparer avec une autre œuvre');
 const reply=guide.ask('Reflets d’horizon');assert.equal(reply.topic,'comparaison');
 assert.deepEqual(reply.works.map(w=>w.slug),['vigilance','reflets-dhorizon']);
});
check('Un mot courant ne détourne pas une question artistique vers un titre',()=>{
 assert.equal(fresh().ask('Pourquoi faut-il de la patience pour peindre ?').topic,'temps-creation');
 assert.equal(fresh().ask('Peut-on peindre à l’huile sur papier ?').topic,'papier');
});
check('Le prix et la disponibilité ne sont jamais déduits des statuts archivés',()=>{
 for(const question of ['Combien coûte Vigilance ?','Vigilance est-elle vendue ?','Quel est son prix ?']){
  const guide=fresh();guide.ask('Vigilance');const reply=guide.ask(question);
  assert.equal(reply.topic,'acquisition');assert.match(text(reply),/confirmer directement/);
  assert(!/[0-9]\s*(€|EUR|euros)/.test(text(reply)));assert(reply.sources.some(s=>s.url.includes('oeuvre=Vigilance')));
 }
 assert(data.works.every(w=>!('sourceStatus' in w)));
});
check('La sélection de zèbres montre uniquement des zèbres documentés',()=>{
 const reply=fresh().ask('Montrez-moi des zèbres');assert(reply.works.length>0);
 for(const card of reply.works)assert.match(data.works.find(w=>w.slug===card.slug).alt,/zèbre/);
});
check('Les petits formats respectent les dimensions réelles du catalogue',()=>{
 const reply=fresh().ask('Montrez-moi les petits formats');assert(reply.works.length>0);
 for(const work of reply.works)assert(Math.max(...work.dimensions.match(/\d+/g).map(Number))<=40);
});
check('Les pluriels des sujets animaliers sont reconnus',()=>{
 assert.equal(fresh().ask('Montrez-moi les lions').works[0].slug,'predation');
 assert.equal(fresh().ask('Montrez-moi les loups').works[0].slug,'force-silencieuse');
});
check('Les trois parcours avancent puis se terminent',()=>{
 for(const journey of data.journeys){
  const guide=fresh();let reply=guide.ask(`Parcours : ${journey.title}`);
  for(let i=0;i<journey.steps.length;i++){
   if(i)reply=guide.ask('Continuer la visite');assert.equal(reply.topic,'visite');assert.equal(reply.works[0].slug,journey.steps[i].slug);
  }
  assert.equal(guide.ask('Terminer la visite').topic,'visite-fin');
 }
});
check('Les suggestions des thèmes ont toutes une réponse disponible',()=>{
 for(const topic of data.topics)for(const question of topic.suggestions){assert.equal(fresh().ask(question).matched,true,`${topic.id}: ${question}`);}
});
check('Le guide s’identifie clairement et ne prétend pas être Patricia',()=>{
 const reply=fresh().ask('Es-tu Patricia ?');assert.equal(reply.topic,'identite');assert.match(text(reply),/pas Patricia/);assert.match(text(reply),/sans intelligence artificielle/);
});
check('Une information factuelle absente est signalée',()=>{
 const reply=fresh().ask('Quelle est la date de création de Vigilance ?');assert.equal(reply.topic,'information-absente');assert.match(text(reply),/ne documente pas/);
});
check('Le guide ne fabrique pas de calendrier hors des années documentées',()=>{
 const reply=fresh().ask('Quelles expositions en 2030 ?');assert.match(text(reply),/ne documente pas/);
});
check('Les dates et horaires répondent depuis la fiche de l’événement',()=>{
 const guide=fresh();let reply=guide.ask('Quelles sont les dates de FINA ?');
 assert.match(text(reply),/2 avril 2027/);assert.match(text(reply),/4 avril 2027/);
 reply=guide.ask('Et les horaires ?');assert.match(text(reply),/13h30/);
});
check('Une question hors sujet ne déclenche pas de réponse inventée',()=>{
 const reply=fresh().ask('Quelle est la météo demain ?');assert.equal(reply.matched,false);assert.equal(reply.topic,'inconnu');
});
check('Les débuts relient la grand-mère, la soie et l’huile à 15 ans',()=>{
 for(const question of ['Quel rôle a joué sa grand-mère ?','Comment Patricia a-t-elle commencé ?','Depuis quand Patricia peint-elle à l’huile ?']){
  const reply=fresh().ask(question);assert.equal(reply.topic,'transmission-familiale',question);
  assert.match(text(reply),/soie/);assert.match(text(reply),/15 ans/);
 }
});
check('Le déclic de 2024 est la fresque de la Percée du Vin Jaune',()=>{
 const reply=fresh().ask('La Percée du Vin Jaune 2024 était-elle sa première exposition ?');
 assert.equal(reply.topic,'declic-2024');assert.match(text(reply),/fresque/);
 assert.match(text(reply),/habitants/);assert.match(text(reply),/n’est pas présenté comme sa première exposition/);
});
check('Le récit professionnel ne transforme pas le mi-temps de 2025 en horaire actuel',()=>{
 const guide=fresh();guide.ask('Vigilance');
 const reply=guide.ask('Quand est-elle devenue artiste-auteur et passée à mi-temps ?');
 assert.equal(reply.topic,'professionnalisation');assert.match(text(reply),/juin 2024|juin de la même année/);
 assert.match(text(reply),/7 janvier 2025/);assert.match(text(reply),/emploi du temps actuel/);
});
check('Les questions de supports et de photographies conduisent vers l’atelier',()=>{
 const supports=fresh().ask('Peint-elle uniquement sur du lin ?');
 assert.equal(supports.topic,'supports');assert.match(text(supports),/papier/);
 const photos=fresh().ask('Utilise-t-elle ses propres photos macro ?');
 assert.equal(photos.topic,'photographie-realisme');assert.match(text(photos),/macrophotographie/);
 for(const reply of [supports,photos])assert(reply.sources.some(source=>source.url==='/atelier/'));
});
check('L’anecdote automobile n’est pas attribuée au tableau Chrome',()=>{
 const reply=fresh().ask('Est-ce que Chrome représente une voiture ?');
 assert.equal(reply.topic,'defis-techniques');assert.match(text(reply),/raisins gris/);
 assert.match(text(reply),/titre de cette peinture n’est pas précisé/);
 assert.equal(fresh().ask('Que représente Chrome ?').works[0].slug,'chrome');
});
check('L’identité de la grand-mère n’est pas inventée',()=>{
 const reply=fresh().ask('Quel était le nom et le métier de sa grand-mère ?');
 assert.equal(reply.topic,'biographie-non-documentee');assert.match(text(reply),/ne précisent ni le nom ni la profession/);
});
check('La réinitialisation remet le contexte à la page en cours',()=>{
 const guide=createGalleryGuide(data,{pathname:'/oeuvres/reflets-dhorizon/'});
 assert.equal(guide.greet().works[0].slug,'reflets-dhorizon');guide.ask('Vigilance');
 assert.equal(guide.reset().works[0].slug,'reflets-dhorizon');
});
check('Les liens de réponse restent internes au site',()=>{
 for(const topic of data.topics){const reply=fresh().ask(topic.suggestions[0]||topic.title);assert(reply.sources.every(s=>s.url.startsWith('/')&&!s.url.startsWith('//')));}
});
check('Les 40 lectures donnent accès aux détails, au geste et au contexte de la bonne œuvre',()=>{
 for(const work of data.works){
  const guide=createGalleryGuide(data,{pathname:work.url});
  const reading=data.artworkReadings.find(item=>item.slug===work.slug);
  assert.equal(reading.details.length,2,work.slug);assert.equal(reading.process.length,3,work.slug);
  for(const [question,chapter,anchor] of [['Explorer ses détails','details','details'],['Le geste de cette œuvre','process','geste'],['Le contexte de cette œuvre','context','contexte']]){
   const reply=guide.ask(question);assert.equal(reply.topic,`oeuvre-${chapter}`,`${work.slug}: ${question}`);
   assert.equal(reply.works[0].slug,work.slug);assert.equal(reply.sources[0].url,`${work.url}#${anchor}`);
   assert(text(reply).includes(chapter==='context'?reading.context[0]:reading[chapter][0].text));
  }
 }
});
check('Le récit du geste distingue la pratique générale du making-of d’une œuvre',()=>{
 const guide=createGalleryGuide(data,{pathname:'/oeuvres/veraison/'});
 const reply=guide.ask('Comment a-t-elle été peinte ?');assert.equal(reply.topic,'oeuvre-process');
 assert.match(text(reply),/pratique de Patricia, mise en regard/);
 assert.equal(guide.ask('Quelle est sa date de création ?').topic,'information-absente');
});
check('Un changement d’œuvre change aussi les détails commentés',()=>{
 const guide=fresh();guide.ask('Vigilance');const zebra=guide.ask('Explorer ses détails');
 guide.ask('Véraison');const grapes=guide.ask('Explorer ses détails');
 assert.equal(zebra.works[0].slug,'vigilance');assert.equal(grapes.works[0].slug,'veraison');
 assert.notDeepEqual(zebra.paragraphs,grapes.paragraphs);
});
check('Le retour à l’œuvre entière garde un lien direct vers son parcours',()=>{
 const guide=createGalleryGuide(data,{pathname:'/oeuvres/fierte/'});
 guide.ask('Explorer ses détails');const reply=guide.ask('Voir l’œuvre entière');
 assert.equal(reply.works[0].slug,'fierte');assert.equal(reply.sources[0].url,'/oeuvres/fierte/');
});
console.log(`${checks} contrôles fonctionnels réussis.`);
