/* Authored dialogue and local text retrieval. No model, API or telemetry. */
export function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

const STOP = new Set(('a au aux avec ce ces cet cette c est de des du d en et elle elles il ils j je la le les l leur leurs ma mes mon ne n nos notre on ou par pas pour que quel quelle quelles quels qui quoi qu sa se ses son sur ta te tes ton tu un une vos votre vous y moi me nous comment pourquoi peut peux pourriez peuton parle parler parlerais savoir connaitre propos propos dire dites s plus tres dont entre sur sont fait cela ca comme aussi merci bien bonjour bonsoir salut svp stp').split(' '));
const LEMMAS = {yeux:'oeil',lions:'lion',loups:'loup',tigres:'tigre',oiseaux:'oiseau',oeils:'oeil',animaux:'animal',animalier:'animal',animaliere:'animal',animalieres:'animal',animaliers:'animal',grappes:'grappe',raisins:'raisin',tableaux:'tableau',oeuvres:'oeuvre',peintures:'peinture',formats:'format',dimensions:'dimension',regards:'regard',lumieres:'lumiere',matieres:'matiere',couleurs:'couleur',zebres:'zebre',elephants:'elephant',cerfs:'cerf',lynxs:'lynx',rouges:'rouge',blancs:'blanc',blanches:'blanc',voyages:'voyage',inspirations:'inspiration',photographies:'photographie',photos:'photographie',photo:'photographie'};
const GENERIC = new Set(['art','oeuvre','peinture','tableau','patricia','lustre','artiste','site','regard','vivant']);
const uniq = values => [...new Set(values.filter(Boolean))];
const words = value => uniq(normalize(value).split(' ').filter(w=>w.length>1 && !STOP.has(w)).map(w=>LEMMAS[w]||w));
const has = (q, expression) => expression.test(q);
const padded = value => ` ${value} `;
const phrase = (q, value) => padded(q).includes(padded(normalize(value)));
const sameWord = (a,b) => {
  if (a === b) return true;
  if (a.length < 5 || b.length < 5 || Math.abs(a.length-b.length)>1) return false;
  let i=0,j=0,edits=0;
  while(i<a.length && j<b.length){
    if(a[i]===b[j]){i++;j++;continue;}
    if(++edits>1)return false;
    if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}
  }
  return edits + (i<a.length || j<b.length ? 1 : 0) <= 1;
};
const formatNumbers = work => (work.dimensions.match(/\d+(?:[.,]\d+)?/g)||[]).map(v=>Number(v.replace(',','.')));
const catalogueURL = '/oeuvres/';

export function createGalleryGuide(data, options={}) {
  if(data?.schemaVersion!==1 || !Array.isArray(data.works) || !Array.isArray(data.topics)) throw new Error('Corpus indisponible');
  const bySlug = new Map(data.works.map(work=>[work.slug,work]));
  const topics = new Map(data.topics.map(topic=>[topic.id,topic]));
  const readings = new Map((data.artworkReadings||[]).map(item=>[item.slug,item]));
  const worksIndex = data.works.map(work=>({work,name:normalize(work.title),tokens:words(work.title),search:words(work.alt+' '+work.title+' '+(readings.get(work.slug)?.keywords||[]).join(' '))}));
  const topicIndex = data.topics.map(topic=>({topic,aliases:(topic.aliases||[]).map(normalize),tokens:words([topic.title,...topic.aliases].join(' ')),body:words(topic.paragraphs.join(' '))}));
  const documents = data.pages.flatMap(page=>page.sections.map(section=>({url:page.url,title:page.title,heading:section.heading,paragraphs:section.paragraphs,tokens:words(section.heading+' '+section.paragraphs.join(' ')),head:words(page.title+' '+section.heading)})));
  let serial=0;
  let state;
  let initialWork=bySlug.get(options.artworkSlug)||worksIndex.find(item=>options.pathname===item.work.url)?.work;

  function resetState(){state={slugs:initialWork?[initialWork.slug]:[],topic:null,journey:null,step:0,compareWith:null,event:null};}
  resetState();
  function card(work){return {slug:work.slug,title:work.title,image:work.thumbnail,dimensions:work.dimensions,technique:work.technique,url:work.url};}
  function response({paragraphs=[],works=[],sources=[],suggestions=[],topic='guide',matched=true,notice,keepContext=false}) {
    const validWorks=uniq(works.map(w=>typeof w==='string'?w:w.slug)).map(slug=>bySlug.get(slug)).filter(Boolean).slice(0,3);
    if(validWorks.length && !keepContext) state.slugs=validWorks.map(w=>w.slug);
    state.topic=topic;
    const safeSources=sources.filter(s=>s && typeof s.url==='string' && s.url.startsWith('/')&&!s.url.startsWith('//'));
    const uniqueSources=[...new Map(safeSources.map(s=>[s.url,s])).values()].slice(0,3);
    return {id:`gallery-${++serial}`,paragraphs:paragraphs.filter(Boolean),works:validWorks.map(card),sources:uniqueSources,suggestions:uniq(suggestions).slice(0,4),topic,matched,...(notice?{notice}:{})};
  }
  function selected(){return state.slugs.map(slug=>bySlug.get(slug)).filter(Boolean);}
  function genericSuggestions(){return ['Explorer le regard animal','La lumière dans les raisins','Commencer une visite guidée','Comment Patricia a-t-elle commencé ?'];}
  function greet(){
    if(initialWork){return response({paragraphs:[`Prenons le temps de regarder « ${initialWork.title} ». Je peux vous accompagner dans ses détails, vous présenter son support ou vous proposer d’autres œuvres du même univers.`],works:[initialWork],sources:[],suggestions:['Que regarder dans cette œuvre ?','Quel est son support ?','D’autres œuvres de cet univers','Quel est son format ?'],topic:'accueil'});}
    return response({paragraphs:['Bienvenue. Un regard animal, une lumière dans le raisin, la matière d’une toile : choisissez le fil de votre visite.','Je suis le guide de la galerie. Je vous accompagne à partir de textes rédigés et des fiches d’œuvres, avec des pistes de lecture à explorer librement.'],suggestions:genericSuggestions(),topic:'accueil'});
  }
  function focusArtwork(slug){
    const work=bySlug.get(slug);
    if(!work)return null;
    initialWork=work;
    resetState();
    return greet();
  }
  function findWorks(query) {
    const q=normalize(query), queryWords=words(q);
    const titleIntent=item=>item.tokens.length!==1 || q===item.name || q===normalize(item.work.slug)
      || q===`que represente ${item.name}` || q===`que montre ${item.name}`
      || has(q,/\b(oeuvre|tableau|peinture|intitule|titre|parle|parlez|decouvrir|approfondir|comparer|compare|format|dimensions|date|annee|mesure|taille|support|prix|coute|disponible|vendu|vendue)\b/);
    const exact=worksIndex.filter(item=>titleIntent(item)&&(phrase(q,item.name)||phrase(q,item.work.slug)));
    // A short title embedded only inside a longer title is not a second work.
    const exactFiltered=exact.filter(item=>!exact.some(other=>other!==item && other.name.length>item.name.length && phrase(other.name,item.name) && !phrase(q.replace(other.name,' '),item.name)));
    if(exactFiltered.length)return exactFiltered.sort((a,b)=>q.indexOf(a.name)-q.indexOf(b.name)).map(item=>item.work).slice(0,3);
    const fuzzy=worksIndex.map(item=>{
      const matched=item.tokens.filter(t=>queryWords.some(w=>sameWord(w,t)));
      const distinctive=matched.filter(t=>!GENERIC.has(t));
      const eligible=item.tokens.length===1 ? titleIntent(item) && matched.length===1 && distinctive.length===1 : matched.length>=2 && matched.length/item.tokens.length>=0.75;
      return {work:item.work,score:eligible ? matched.length/item.tokens.length+matched.length*.1 : 0};
    }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score);
    if(fuzzy.length && (fuzzy.length===1 || fuzzy[0].score>fuzzy[1].score+.15))return [fuzzy[0].work];
    return [];
  }
  function workReading(work,more=false){
    const reading=readings.get(work.slug);
    const fallback=work.category==='animal'
      ? 'Une piste de lecture : observez ce que le cadrage vous laisse approcher, puis ce qu’il laisse hors champ. Le détail peut susciter une impression de proximité, sans que le tableau raconte toute l’histoire de l’animal.'
      : 'Une piste de lecture : suivez les passages entre ombre, reflet et transparence. Le raisin peut alors se lire comme une forme et une lumière, autant que comme un fruit familier.';
    return response({paragraphs:[`« ${work.title} » — ${work.technique}, ${work.dimensions}.`,...(reading?.paragraphs||[fallback]),...(more?['Prenez un instant pour nommer ce qui retient votre regard : un contour, une couleur ou une relation entre les formes. Cette observation vous appartient ; elle peut ouvrir la suite de notre échange.']:[])],works:[work],sources:[{title:'La fiche de l’œuvre',url:work.url},{title:'La démarche de Patricia',url:'/artiste/'}],suggestions:[...(reading?.suggestions||[]).slice(0,2),'Quel est son format ?','Comparer avec une autre œuvre'],topic:'oeuvre'});
  }
  function topicReply(id,context=[]){
    const topic=topics.get(id);
    if(!topic)return null;
    const keep=context.length>0;
    return response({paragraphs:topic.paragraphs,works:keep?context:topic.works,sources:topic.sources,suggestions:keep?[`Revenir à ${context[0].title}`,...topic.suggestions]:topic.suggestions,topic:id,keepContext:keep});
  }
  function roomChapter(work,chapter){
    const reading=readings.get(work.slug);
    if(!reading?.[chapter]?.length)return workReading(work,true);
    const configurations={
      details:{title:'Deux détails pour regarder autrement',anchor:'details',paragraphs:reading.details.map(detail=>`${detail.title}. ${detail.text}`),suggestions:['Le geste de cette œuvre','Le contexte de cette œuvre','Voir l’œuvre entière']},
      process:{title:'La pratique de Patricia, mise en regard de cette œuvre',anchor:'geste',paragraphs:reading.process.map(step=>`${step.label} — ${step.title}. ${step.text}`),suggestions:['Explorer ses détails','Le contexte de cette œuvre','Quel est son support ?']},
      context:{title:'Cette œuvre dans l’univers de Patricia',anchor:'contexte',paragraphs:reading.context,suggestions:['Explorer ses détails','Le geste de cette œuvre','D’autres œuvres de cet univers']},
    };
    const section=configurations[chapter];
    return response({paragraphs:[`« ${work.title} » — ${section.title}.`,...section.paragraphs],works:[work],sources:[{title:section.title,url:`${work.url}#${section.anchor}`}],suggestions:section.suggestions,topic:`oeuvre-${chapter}`});
  }
  function dimensions(works){
    if(!works.length)return response({paragraphs:['De quelle œuvre souhaitez-vous connaître le format ? Donnez-moi son titre, ou choisissez un tableau dans la galerie.','Les formats sont indiqués en centimètres sur chaque fiche. Ils peuvent changer la manière de regarder : approche intime d’un petit format, présence plus enveloppante d’une grande toile.'],suggestions:['Le format de Vigilance','Le format de Reflets d’horizon','Montrez-moi les petits formats'],sources:[{title:'Les œuvres et leurs formats',url:catalogueURL}],topic:'format'});
    return response({paragraphs:works.map(w=>`« ${w.title} » mesure ${w.dimensions}. Technique : ${w.technique.toLowerCase()}.`),works,sources:works.map(w=>({title:`Fiche : ${w.title}`,url:w.url})),suggestions:[`Parlez-moi de ${works[0].title}`,'Pourquoi le format change-t-il le regard ?','Quel est son prix ?'],topic:'format'});
  }
  function acquisition(works){
    return response({paragraphs:[works.length?`Pour ${works.map(w=>`« ${w.title} »`).join(' et ')}, le prix et la disponibilité sont à confirmer directement auprès de Patricia.`:'Les prix et les disponibilités sont communiqués directement par Patricia. Le catalogue présente aussi des œuvres qui ont pu rejoindre une collection.','Le guide ne dispose pas d’un stock actualisé et ne réserve pas de tableau. Vous pouvez ouvrir une demande avec le titre de l’œuvre déjà renseigné.'],works,sources:[{title:'Se renseigner auprès de Patricia',url:works.length?`/contact/?oeuvre=${encodeURIComponent(works[0].title)}`:'/contact/'},{title:'Comment acquérir une œuvre',url:'/acquerir/'}],suggestions:['Comment choisir une œuvre ?','Parlez-moi de la certification','Comment contacter Patricia ?'],topic:'acquisition'});
  }
  function compare(works){
    if(works.length<2){
      const first=works[0]||selected()[0];
      state.compareWith=first?.slug||'choose';
      if(first)state.slugs=[first.slug];
      const alternatives=data.works.filter(w=>w.slug!==first?.slug && (!first||w.category===first.category)).slice(0,2);
      return response({paragraphs:[first?`Avec quelle œuvre souhaitez-vous comparer « ${first.title} » ?`:'Quelles œuvres souhaitez-vous rapprocher ? Vous pouvez écrire deux titres dans la même question.','Nous pourrons observer leur format, leur support et la manière dont leurs sujets orientent le regard.'],works:first?[first,...alternatives]:['vigilance','reflets-dhorizon'],suggestions:first?alternatives.map(w=>`Comparer ${first.title} et ${w.title}`):['Comparer Vigilance et Reflets d’horizon','Comparer L’œil du silence et Les joyaux du cep'],sources:[{title:'Parcourir les œuvres',url:catalogueURL}],topic:'comparaison',keepContext:true});
    }
    const [a,b]=works;
    state.compareWith=null;
    const sameCategory=a.category===b.category;
    const sameTechnique=normalize(a.technique)===normalize(b.technique);
    const framing=sameCategory?(a.category==='animal'?'Essayez de comparer la distance que vous ressentez avec chaque animal. Où votre œil se pose-t-il d’abord ? Que vous laisse imaginer ce qui n’est pas montré ?':'Regardez comment chaque tableau distribue les volumes, les reflets et les couleurs. Quel passage d’une zone claire à une zone sombre vous retient le plus ?'):'Le regard animal et le raisin mettent en jeu deux formes d’attention au vivant. Une lecture possible consiste à chercher, dans chaque tableau, le détail qui transforme un sujet familier en présence.';
    return response({paragraphs:[`Mettons « ${a.title} » et « ${b.title} » en regard.`,`« ${a.title} » : ${a.dimensions}, ${a.technique.toLowerCase()}. « ${b.title} » : ${b.dimensions}, ${b.technique.toLowerCase()}.`,sameTechnique?'Les deux œuvres partagent la même technique répertoriée. Leur sujet, leur format et leur composition offrent d’autres points de comparaison.':'Leurs supports ou leur désignation technique diffèrent dans le catalogue. C’est un point concret à observer avant d’interpréter les images.',framing,'Ce rapprochement est une proposition de visite, pas une intention comparative attribuée à l’artiste.'],works:[a,b],sources:[{title:a.title,url:a.url},{title:b.title,url:b.url}],suggestions:[`Approfondir ${a.title}`,`Approfondir ${b.title}`,'Comment regarder une œuvre ?'],topic:'comparaison'});
  }
  function journeyStep(journey,index){
    const step=journey.steps[index];
    const work=bySlug.get(step.slug);
    state.journey=journey.id;state.step=index;state.compareWith=null;
    const last=index===journey.steps.length-1;
    return response({paragraphs:[index===0?journey.intro:`Poursuivons la visite avec « ${work.title} ».`,...step.paragraphs,step.question],works:[work],sources:[{title:work.title,url:work.url}],suggestions:[last?'Terminer la visite':'Continuer la visite',`Approfondir ${work.title}`,'Quel est son format ?',last?'Choisir un autre parcours':'Changer de parcours'],topic:'visite'});
  }
  function chooseJourney(){return response({paragraphs:['Choisissez le fil de votre visite. Chaque parcours rapproche trois tableaux et propose une question pour prendre le temps de les regarder.'],suggestions:data.journeys.map(j=>`Parcours : ${j.title}`),sources:[{title:'Les univers de Patricia',url:'/univers/'}],topic:'choix-visite'});}
  function finishJourney(){state.journey=null;return response({paragraphs:['Notre parcours s’achève ici. Vous pouvez revenir à une œuvre, explorer un autre fil ou prolonger la rencontre avec Patricia.','Quel tableau aimeriez-vous garder en tête ?'],works:selected(),suggestions:['Choisir un autre parcours','Comment acquérir une œuvre ?','Comment contacter Patricia ?'],sources:[{title:'Toutes les œuvres',url:catalogueURL}],topic:'visite-fin'});}
  function eventDetails(query){
    const all=data.events||[];
    let events=all;
    if(has(query,/\b(bruxelles|animal art)\b/))events=all.filter(e=>e.url.includes('bruxelles'));
    else if(has(query,/\b(festival|fina|inter nature|haut jura|saint claude)\b/))events=all.filter(e=>e.url.includes('fina'));
    else if(state.event && has(query,/\b(horaire|horaires|date|dates|lieu|adresse|acces|quand)\b/))events=all.filter(e=>e.url===state.event);
    if(!events.length)return topicReply('expositions');
    state.event=events.length===1?events[0].url:null;
    const format=value=>new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Paris'}).format(new Date(value+'T12:00:00Z'));
    return response({paragraphs:[...events.map(e=>`${e.name} : du ${format(e.start)} au ${format(e.end)}, à ${e.place}.`),...(events.length===1?events[0].practical:[]),'Ces informations reprennent le calendrier publié sur le site. La fiche de chaque exposition donne accès aux précisions de l’organisateur.'],sources:events.map(e=>({title:e.name,url:e.url})),suggestions:events.length===1?['Quelles sont les autres expositions ?','Comment regarder une œuvre ?','Comment contacter Patricia ?']:['Voir Animal Art Bruxelles 2027','Voir le Festival Inter’Nature 2027','Comment contacter Patricia ?'],topic:'expositions',keepContext:true});
  }
  function recommendations(query){
    const q=normalize(query), tokens=words(q);
    const subjectTerms=['zebre','elephant','cerf','lynx','sanglier','becasse','palombe','tigre','lion','loup','felin','oiseau','raisin','grappe','vigne'];
    const subjects=subjectTerms.filter(t=>tokens.some(w=>sameWord(w,t)));
    const small=has(q,/\b(petit|petits|intime|miniature)\b/);
    const large=has(q,/\b(grand|grands|monumental|monumentale)\b/);
    const scored=worksIndex.map(item=>({work:item.work,score:tokens.reduce((n,t)=>n+(item.search.some(w=>sameWord(t,w))?(GENERIC.has(t)?0.4:2):0),0)}))
      .filter(item=>(!small||Math.max(...formatNumbers(item.work))<=40)&&(!large||Math.max(...formatNumbers(item.work))>=100))
      .filter(item=>!subjects.length||subjects.some(s=>words(item.work.alt).some(w=>sameWord(s,w))))
      .sort((a,b)=>b.score-a.score);
    const candidates=scored.filter(item=>item.score>0||small||large).slice(0,3).map(item=>item.work);
    if(candidates.length){
      return response({paragraphs:[small?'Voici quelques petits formats du catalogue. Leur échelle invite à s’approcher, à donner du temps à un détail.':large?'Voici quelques grands formats du catalogue. Regardez leurs dimensions : la rencontre avec l’œuvre entière peut être différente de celle avec sa reproduction à l’écran.':'Voici des œuvres du catalogue en lien avec votre recherche. Choisissez-en une pour entrer dans son sujet, sa matière et son format.'],works:candidates,sources:[{title:'Explorer la galerie',url:catalogueURL}],suggestions:[...candidates.slice(0,2).map(w=>`Parlez-moi de ${w.title}`),candidates.length>1?`Comparer ${candidates[0].title} et ${candidates[1].title}`:'Comment regarder une œuvre ?'],topic:'selection'});
    }
    return topicReply('choisir-une-oeuvre')||chooseJourney();
  }
  function rankTopics(query){
    const q=normalize(query), tokens=words(q);
    return topicIndex.map(item=>{
      const aliases=item.aliases.filter(a=>a.length>3 && phrase(q,a));
      const significant=tokens.filter(t=>!GENERIC.has(t));
      const hits=significant.filter(t=>item.tokens.some(w=>sameWord(t,w)));
      const bodyHits=significant.filter(t=>item.body.some(w=>sameWord(t,w)));
      let score=aliases.reduce((n,a)=>n+3+words(a).length,0)+hits.length*2+bodyHits.length*.25;
      if(!hits.length && !aliases.length)score=0;
      return {topic:item.topic,score};
    }).sort((a,b)=>b.score-a.score);
  }
  function retrieve(query){
    const terms=words(query).filter(t=>!GENERIC.has(t));
    if(!terms.length)return [];
    return documents.map(doc=>{
      const hits=terms.filter(t=>doc.tokens.some(w=>sameWord(w,t)));
      const headHits=terms.filter(t=>doc.head.some(w=>sameWord(w,t)));
      return {...doc,score:hits.length+headHits.length*2,coverage:hits.length/terms.length};
    }).filter(doc=>doc.score>=2 && doc.coverage>=0.55).sort((a,b)=>b.score-a.score).slice(0,2);
  }
  function ask(value){
    const input=String(value??'').trim().slice(0,600), q=normalize(input);
    if(!q)return response({paragraphs:['Écrivez un titre, une question ou choisissez une piste de visite.'],suggestions:genericSuggestions(),matched:false,topic:'aide'});
    if(has(q,/\b(etes vous patricia|es tu patricia|tu es patricia|qui es tu|qui etes vous|es tu une ia|intelligence artificielle|chatgpt|robot|chatbot)\b/))return response({paragraphs:['Je suis le guide interactif du site, pas Patricia. Je fonctionne sans intelligence artificielle : je retrouve des réponses rédigées, des fiches d’œuvres et des passages des pages.','Les interprétations sont proposées comme des pistes de regard. Pour échanger personnellement avec Patricia, utilisez le lien de contact. Vos questions restent dans cette page et ne sont pas envoyées à un service externe.'],sources:[{title:'Échanger avec Patricia',url:'/contact/'},{title:'Confidentialité',url:'/confidentialite/'}],suggestions:genericSuggestions(),topic:'identite'});
    if(/^(bonjour|bonsoir|salut|coucou)( patricia)?$/.test(q))return greet();
    if(has(q,/\b(revenir aux oeuvres|toutes les oeuvres|toute la galerie|parcourir la galerie)\b/))return response({paragraphs:[`La galerie réunit ${data.workCount} peintures, entre regards animaliers et lumières de la vigne. Vous pouvez la parcourir librement ou choisir un tableau pour commencer notre échange.`],works:['vigilance','les-joyaux-du-cep','loeil-du-silence'],sources:[{title:'Les 40 œuvres',url:catalogueURL}],suggestions:['Parlez-moi de Vigilance','Parlez-moi des Joyaux du cep','Commencer une visite guidée'],topic:'galerie'});
    if(/^(merci|merci beaucoup|c est beau|tres beau|super|parfait)$/.test(q))return response({paragraphs:['Avec plaisir. Il suffit parfois de rester un peu plus longtemps devant un détail pour qu’une autre lecture apparaisse.'],suggestions:['Continuer la visite','Une autre œuvre','Comment contacter Patricia ?'],topic:'conversation',keepContext:true});
    if(has(q,/\b(terminer la visite|arreter la visite|fin du parcours)\b/))return finishJourney();
    if(has(q,/\b(changer de parcours|choisir un autre parcours|autre visite)\b/)){state.journey=null;return chooseJourney();}
    if(has(q,/\b(continuer la visite|suivant|prochaine etape|poursuivre la visite)\b/)){
      const journey=data.journeys.find(j=>j.id===state.journey);
      return journey?(state.step+1<journey.steps.length?journeyStep(journey,state.step+1):finishJourney()):chooseJourney();
    }
    const requestedJourney=data.journeys.find(j=>phrase(q,j.title)||(j.aliases||[]).some(a=>normalize(a).length>8&&phrase(q,a)));
    if(requestedJourney && has(q,/\b(parcours|visite|commencer|guider|guide|decouvrir)\b/))return journeyStep(requestedJourney,0);
    if(has(q,/\b(visite guidee|guidez moi|guide moi|commencer une visite|commencer le parcours|faire une visite)\b/))return chooseJourney();
    const explicit=findWorks(input);
    const active=explicit.length?explicit:selected();
    // Specific biographical questions precede broad rules about time, paintings
    // and exhibitions, while an explicitly named work keeps its own context.
    const familyQuestion=has(q,/\b(grand mere|grandmere)\b/);
    if(familyQuestion && has(q,/\b(nom|prenom|profession|metier|identite|adresse|patrimoine|terrain|terrains)\b/))return response({paragraphs:['Les portraits cités sur le site ne précisent ni le nom ni la profession de la grand-mère de Patricia. Ils racontent son rôle dans la découverte de la peinture sur soie, puis de l’huile à 15 ans.','Je peux vous présenter cette transmission artistique et la suite du parcours de Patricia.'],sources:[{title:'Les débuts de Patricia',url:'/artiste/'},{title:'Les entretiens de référence',url:'/informations/'}],suggestions:['Comment Patricia a-t-elle commencé ?','Quel a été le déclic de 2024 ?'],topic:'biographie-non-documentee',keepContext:true});
    if(!explicit.length){
      if(familyQuestion || has(q,/\b(soie|quinze ans|15 ans|enfance|debuts|premiers tubes|premieres peintures|commence a peindre|commence la peinture|appris a peindre|depuis quand.*(?:peint|huile)|comment.*(?:commence|debute))\b/))return topicReply('transmission-familiale',selected().slice(0,1));
      if(has(q,/\b(percee|vin jaune|fresque|municipalite|declic|tournant)\b/))return topicReply('declic-2024',selected().slice(0,1));
      if(has(q,/\b(artiste auteur|professionnalisation|metier|auxiliaire|puericulture|creche|mi temps|moitie|1er juin|premier juin|devenue professionnelle|devenir professionnelle)\b/))return topicReply('professionnalisation',selected().slice(0,1));
      if(has(q,/\b(supports|lin ou papier|toile ou papier|lin et papier|papier et lin|sur quoi peint patricia)\b/) || has(q,/\b(?:toujours|uniquement|exclusivement) (?:sur )?(?:de la toile de |une toile de |du |le )?lin\b/))return topicReply('supports',selected().slice(0,1));
      if(has(q,/\b(petits formats)\b/) && has(q,/\b(huile|papier|support)\b/))return topicReply('papier',selected().slice(0,1));
    }
    if(has(q,/\b(voiture|carrosserie|automobile|defi technique|defis techniques)\b/))return topicReply('defis-techniques');
    if(has(q,/\b(prix|coute|couter|couterait|cout|tarif|vaut|acheter|achat|acquerir|disponible|disponibilite|vendu|vendue|stock|reserve|reserver|budget|euro|euros)\b/))return acquisition(active);
    if(state.event && has(q,/\b(horaire|horaires|date|dates|lieu|adresse|acces|quand)\b/) && !has(q,/\b(patricia|atelier|creation|peint|peinte)\b/) && !explicit.length)return eventDetails(q);
    if(has(q,/\b(contacter|contact|telephone|telephoner|mail|email|ecrire|envoyer|adresse|rendez vous|rendre visite|horaires de l atelier)\b/)){
      return response({paragraphs:[`Vous pouvez écrire à Patricia à ${data.contact.email}, ou l’appeler au ${data.contact.phone}.`,`L’adresse professionnelle indiquée est ${data.contact.address}. Pour une rencontre, prenez contact avant de vous déplacer. Le guide ne confirme pas de rendez-vous et n’envoie aucun message.`,...(active.length?[`Pour parler de « ${active[0].title} », le lien ci-dessous ouvre une demande avec le titre déjà renseigné.`]:[])],works:active.slice(0,1),sources:[{title:'Préparer un message à Patricia',url:active.length?`/contact/?oeuvre=${encodeURIComponent(active[0].title)}`:'/contact/'}],suggestions:['Où voir les œuvres exposées ?','Comment acquérir une œuvre ?','Revenir aux œuvres'],topic:'contact',keepContext:true});
    }
    if(has(q,/\b(date de creation|annee de creation|quand.*peint|quand.*realise|signature|numero de serie|proprietaire|collectionneur|valeur future)\b/)&&active.length){return response({paragraphs:[`Le site ne documente pas cette information pour ${active.map(w=>`« ${w.title} »`).join(' et ')}. Je préfère m’en tenir aux éléments publiés : le titre, la technique et le format.`,`Patricia pourra vous préciser l’histoire et les informations particulières de l’œuvre.`],works:active,sources:[{title:'Interroger Patricia',url:`/contact/?oeuvre=${encodeURIComponent(active[0].title)}`}],suggestions:['Quel est son format ?',`Parlez-moi de ${active[0].title}`],topic:'information-absente'});}
    if(has(q,/\b(influence|influences|inspire de|maitre|maitres|monet|caravage|bacon|vermeer|dali|picasso)\b/) && !has(q,/\b(nature|jura|vigne|animal|inspiration)\b/))return response({paragraphs:['Le site présente l’attention de Patricia à la nature, aux animaux et au vignoble jurassien. Il ne documente pas de filiation précise avec un peintre ou un mouvement.','On peut proposer des rapprochements visuels, mais ils ne doivent pas devenir une influence attribuée à l’artiste sans son témoignage.'],sources:[{title:'Le parcours et la démarche',url:'/artiste/'}],suggestions:['Qu’est-ce qui inspire Patricia ?','Pourquoi le regard animal ?','Comment travaille Patricia ?'],topic:'influences'});
    const comparing=has(q,/\b(comparer|comparaison|difference|rapprocher|rapprochement|face a face|et avec)\b/);
    if(comparing){
      const pair=explicit.length>=2?explicit:explicit.length===1&&selected().length&&selected()[0].slug!==explicit[0].slug?[selected()[0],explicit[0]]:active;
      return compare(pair);
    }
    if(has(q,/\b(dimension|dimensions|mesure|mesures|taille|cm|centimetres|format|formats)\b/)&&!has(q,/\b(pourquoi|change|echelle|importance|petit|petits|grand|grands)\b/))return dimensions(active);
    if(active.length && has(q,/\b(sa technique|son support|quel support|quelle technique|sur quoi|est elle a l huile|est il a l huile)\b/))return response({paragraphs:active.map(w=>`La technique indiquée pour « ${w.title} » est : ${w.technique.toLowerCase()}.`),works:active,sources:active.map(w=>({title:w.title,url:w.url})),suggestions:['Pourquoi la peinture à l’huile ?',normalize(active[0].technique).includes('papier')?'Pourquoi peindre sur papier ?':'Pourquoi le lin naturel ?','Quel est son format ?'],topic:'technique'});
    if(active.length && has(q,/\b(explorer ses details|explorer les details|montre.*details|voir.*details|decrire.*details|details de cette oeuvre)\b/))return roomChapter(active[0],'details');
    if(active.length && has(q,/\b(le geste de cette oeuvre|le geste de ce tableau|processus de cette oeuvre|comment.*(?:construite|peinte|composee)|etapes de creation)\b/))return roomChapter(active[0],'process');
    if(active.length && has(q,/\b(contexte de cette oeuvre|contexte de ce tableau|quel est son contexte|contexte artistique)\b/))return roomChapter(active[0],'context');
    if(active.length && has(q,/\b(voir l oeuvre entiere)\b/))return response({paragraphs:[`Retrouvons « ${active[0].title} » dans son ensemble. Son parcours permet de passer de la reproduction complète aux détails, puis de revenir au cartel.`],works:active.slice(0,1),sources:[{title:'Voir l’œuvre et son parcours',url:active[0].url}],suggestions:['Que regarder dans cette œuvre ?','Explorer ses détails','Le geste de cette œuvre'],topic:'oeuvre'});
    if(active.length && has(q,/\b(que regarder|quoi regarder|details? observer|details? regarder|que faut il observer|detail a observer)\b/))return workReading(active[0],true);
    if(has(q,/\b(combien de temps|duree|heures|jours pour|temps de creation|temps faut)\b/) || (!explicit.length && has(q,/\b(patience|lenteur|minutie|temps)\b/)))return topicReply('temps-creation',active);
    if(has(q,/\b(exposition|expositions|expose|exposer|salon|festival|agenda|bruxelles|fina|vernissage|ou voir)\b/)){
      const year=q.match(/\b20\d{2}\b/)?.[0];
      if(year && !['2025','2026','2027'].includes(year))return response({paragraphs:[`Le calendrier présent sur ce site ne documente pas d’exposition pour ${year}. Les rendez-vous et les archives disponibles restent consultables dans l’agenda.`,`Pour un programme plus récent, prenez contact avec Patricia ou consultez les liens des organisateurs depuis les fiches d’événements.`],sources:[{title:'Expositions et archives',url:'/expositions/'},{title:'Contacter Patricia',url:'/contact/'}],suggestions:['Quelles expositions en 2027 ?','Comment contacter Patricia ?'],topic:'expositions'});
      if(has(q,/\b(2025|2026|passee|passees|dole|salbris|saline|nuits|mantes)\b/)){
        const page=data.pages.find(p=>p.url==='/expositions/');
        return response({paragraphs:['Les archives du site mentionnent notamment Arbois et Nuits-Saint-Georges en 2026, Mantes-la-Jolie en mars 2026, puis Salbris, la Saline royale et la Chapelle des Carmélites de Dole en 2025.','Ces rendez-vous appartiennent aux archives. La page Expositions les distingue des événements annoncés.'],sources:[{title:page.title,url:page.url}],suggestions:['Quelles expositions en 2027 ?','Comment contacter Patricia ?'],topic:'archives'});
      }
      return eventDetails(q);
    }
    if(explicit.length>=2)return compare(explicit);
    if(explicit.length===1 && state.compareWith && (q===normalize(explicit[0].title)||q===normalize(explicit[0].slug)||/^(avec|et) /.test(q))){
      const first=bySlug.get(state.compareWith);state.compareWith=null;
      return first&&first.slug!==explicit[0].slug?compare([first,explicit[0]]):compare([explicit[0]]);
    }
    if(explicit.length===1){state.compareWith=null;return workReading(explicit[0],has(q,/\b(approfondir|davantage|plus loin)\b/));}
    if(has(q,/\b(revenir a|cette oeuvre|ce tableau|cette peinture|approfondir|encore|davantage|en dire plus)\b/) && selected().length===1 && !has(q,/\b(pourquoi|lumiere|couleur|matiere|cadrage|regard|huile|lin|papier)\b/))return workReading(selected()[0],true);
    if(has(q,/\b(autre oeuvre|autre tableau|autre peinture|autres oeuvres|autres tableaux|autres peintures|meme serie|cette serie|cet univers|meme univers)\b/)){
      const current=selected();const category=current[0]?.category;
      const currentWords=new Set(current.length?words(current[0].alt+' '+current[0].title):[]);
      const next=data.works.filter(w=>!state.slugs.includes(w.slug)&&(!category||w.category===category)).map(work=>({work,score:words(work.alt+' '+work.title).filter(word=>!GENERIC.has(word)&&currentWords.has(word)).length})).sort((a,b)=>b.score-a.score).slice(0,3).map(item=>item.work);
      return response({paragraphs:[category?`Poursuivons dans ${category==='animal'?'l’univers des regards animaliers':'l’univers de la vigne et de la lumière'}. Ces œuvres offrent d’autres cadrages, matières ou formats à découvrir.`:'Voici d’autres œuvres pour prolonger votre visite. Choisissez un titre pour l’explorer, ou rapprochez deux tableaux.'],works:next,suggestions:next.map(w=>`Parlez-moi de ${w.title}`),sources:[{title:'La galerie complète',url:catalogueURL}],topic:'selection',keepContext:Boolean(current.length)});
    }
    if(has(q,/\b(montre|montrer|montrez|cherche|recherche|trouver|propose|proposez|recommande|recommandez|petits formats|grands formats|zebre|zebres|elephant|elephants|cerf|cerfs|lynx|becasse|sanglier|palombe|tigre|lion|lions|loup|loups)\b/)&&!has(q,/\b(pourquoi|comment|symbolise|symbolique|represente|signification)\b/))return recommendations(q);
    const topicRules=[
      ['certification',/\b(certifie|certification|cotation|cote|i cac|icac|reconnaissance)\b/],
      ['parcours-artiste',/\b(nee|naissance|age|autodidacte|biographie|parcours de patricia|qui est patricia|appris|formation|doubs)\b/],
      ['papier',/\b(papier)\b/],
      ['lin',/\b(lin|toile naturelle|trame|colle de peau|chassis)\b/],
      ['huile',/\b(huile|medium|pigment|vernis|glacis|sechage)\b/],
      ['photographie-realisme',/\b(hyperrealisme|hyperrealiste|realisme|realiste|photographie|photo|photos|photographies|macrophotographie|macrophotographies|macro|cliches)\b/],
      ['cadrage',/\b(cadrage|cadre|gros plan|hors champ|recadre|fragment)\b/],
      ['echelle-format',/\b(echelle|format|formats|monumental)\b/],
      ['fond-respiration',/\b(fond|vide|respiration|espace negatif)\b/],
      ['composition',/\b(composition|rythme|equilibre|ligne|lignes|diagonale)\b/],
      ['couleurs',/\b(couleur|couleurs|palette|rouge|vert|contraste|contrastes)\b/],
      ['lumiere',/\b(lumiere|reflet|reflets|transparence|translucide|ombre|ombres)\b/],
      ['protection-vivant',/\b(preserver|preservation|fragilite|fragile|proteger|ecologie|biodiversite|protection)\b/],
      ['regard-animal',/\b(regard|regards|oeil|yeux|animal|animaux|animalier|animaliers)\b/],
      ['vigne-jura',/\b(vigne|raisin|raisins|vendange|grappe|terroir|vignoble)\b/],
      ['emotion',/\b(emotion|emotions|ressentir|sensibilite|sentiment|me touche|ressens|fierte|discretion)\b/],
      ['choisir-une-oeuvre',/\b(choisir|choix|selection|chez moi|offrir|decoration|accrocher)\b/],
      ['observer-une-oeuvre',/\b(comment regarder|regarder une oeuvre|observer|comprendre une oeuvre|debutant|debutante)\b/],
      ['commande-expedition',/\b(commande|commander|personnalise|expedition|expedier|livraison|livrer|transport)\b/],
      ['droits-images',/\b(droit|droits|copyright|reutiliser|reproduire|telecharger|reproduction)\b/],
      ['demarche',/\b(demarche|concept|intention|creation|inspiration|inspire|travaille|travail|atelier|matiere|pinceau)\b/],
    ];
    for(const [id,re] of topicRules)if(has(q,re))return topicReply(id,selected().slice(0,1));
    const ranking=rankTopics(q);
    if(ranking[0]?.score>=4 && ranking[0].score >= (ranking[1]?.score||0)+1)return topicReply(ranking[0].topic.id,selected().slice(0,1));
    const relevant=retrieve(input);
    if(relevant.length){
      const uniquePages=[...new Map(relevant.map(doc=>[doc.url,doc])).values()];
      return response({paragraphs:['Voici un passage du site en lien avec les mots de votre question :',...uniquePages.slice(0,2).map(doc=>doc.paragraphs.join(' ').slice(0,900)),'Souhaitez-vous poursuivre avec une œuvre précise ou avec la démarche de Patricia ?'],sources:uniquePages.map(doc=>({title:doc.title,url:doc.url})),suggestions:genericSuggestions(),matched:true,topic:'recherche-site'});
    }
    return response({paragraphs:['Je ne trouve pas de réponse suffisamment précise à cette formulation dans les contenus du site. Vous pouvez donner le titre d’une œuvre, reformuler autour d’un thème ou choisir une piste ci-dessous.','Pour une information qui n’est pas publiée — l’histoire personnelle d’un tableau, sa disponibilité ou un projet particulier — Patricia reste votre interlocutrice.'],sources:[{title:'Poser la question à Patricia',url:'/contact/'}],suggestions:genericSuggestions(),matched:false,topic:'inconnu'});
  }
  return {greet,ask,focusArtwork,context(){return selected()[0]?card(selected()[0]):null;},reset(){resetState();return greet();}};
}
