from pathlib import Path
from html import escape
from urllib.parse import quote
import json, os, re, unicodedata
from PIL import Image
from editorial import page_heading, contact_panel, artist_opening, prepare_content
from curatorial import homepage
from exhibition import detail_body
from artwork_rooms import STORIES
from mobile_app import page_kind, mobile_header, mobile_shell, save_button, detail_actions, detail_navigation, icon as app_icon

ROOT=Path(__file__).parent
OUT=ROOT/'dist'
BASE=os.environ.get('SITE_ORIGIN', json.loads((ROOT/'site.config.json').read_text())['origin']).rstrip('/')
ART=json.loads((ROOT/'research/artworks.json').read_text())
BY={a['slug']:a for a in ART}
SMALL_WIDTH={a['slug']:Image.open(OUT/a['thumbnail'].lstrip('/')).width for a in ART}
LABEL={'animal':'Regards animaliers','vigne':'Vigne & lumière'}
MAIL='patricialustre39@gmail.com'
SOURCES={
 'hebdo39':'https://hebdo39.net/rencontre-avec-patricia-lustre-leclosion-dune-artiste/',
 'icac':'https://www.i-cac.fr/artiste/lustre-patricia.html',
 'fina':'https://www.fina-hautjura.fr/edition-2027-patricia-lustre/',
 'fina_info':'https://www.fina-hautjura.fr/edition-2027-informations-pratiques/',
 'animal':'https://animalartbruxelles.com/artiste/lustre-patricia',
 'animal_info':'https://animalartbruxelles.com/venir-au-salon-bruxelles',
 'instagram':'https://www.instagram.com/lustre.patricia/',
 'arbois':'https://www.infolocale.fr/evenements/evenement-arbois-exposition-musee-patricia-lustre-2009590316',
}
PAGES=[]

def e(s): return escape(str(s),quote=True)
def ext(url,label,cls='text-link'):
 return f'<a class="{cls}" href="{e(url)}" target="_blank" rel="noopener noreferrer">{label}<span class="sr-only"> (nouvel onglet)</span></a>'
def btn(url,label,style='dark'):return f'<a class="button {style}" href="{e(url)}">{label}</a>'
def artwork_image(slug,cls='',large=False,eager=False):
 a=BY[slug]
 sizes='(max-width: 800px) 180vw, 100vw' if cls=='encounter-image' else '100vw' if (cls=='cinema-image' or slug=='au-dela-du-rouge') else '(max-width: 800px) 92vw, 55vw'
 return f'<img data-artwork-image="{slug}" class="{cls}" src="{a["image"] if large else a["thumbnail"]}" srcset="{a["thumbnail"]} {SMALL_WIDTH[slug]}w, {a["image"]} {a["width"]}w" sizes="{sizes}" width="{a["width"]}" height="{a["height"]}" alt="{e(a.get("alt",a["title"]+", peinture de Patricia Lustre"))}" loading="{"eager" if eager else "lazy"}" {"fetchpriority=high" if eager else ""} decoding="async">'
def card(a,delay=0):
 return f'''<article class="art-card" data-reveal="up" data-delay="{delay:.2f}" data-category="{a['category']}" data-title="{e(a['title'])}" data-artwork-slug="{a['slug']}">
 <a href="/oeuvres/{a['slug']}/" class="art-link"><div class="art-frame">{artwork_image(a['slug'])}<span class="art-discover">Découvrir l’œuvre</span></div>
 <div class="art-caption"><h3>{e(a['title'])}</h3><span>{e(a['dimensions'])}</span></div><p class="art-technique">{e(a['technique'])}</p></a>{save_button(a)}</article>'''
def cards(slugs,cls='art-grid'):
 return f'<div class="{cls}">'+''.join(card(BY[s],(i%3)*.07) for i,s in enumerate(slugs))+'</div>'
def page_head(kicker,title,text='',extra=''):
 return page_heading(kicker,title,text,extra)
def contact_band():
 return contact_panel(btn)
def header(active,path='/'):
 links=[('processus','/#creation','Le processus'),('oeuvres','/oeuvres/','Les œuvres'),('univers','/univers/','Les univers'),('artiste','/artiste/','L’artiste'),('expositions','/expositions/','Expositions')]
 nav=''.join(f'<a href="{u}" {"aria-current=page" if active==k else ""}>{label}</a>' for k,u,label in links)
 back,app_menu=mobile_header(path)
 return f'''<a class="skip-link" href="#main">Aller au contenu</a><header class="site-header"><div class="header-inner wrap">{back}<a class="brand" href="/" aria-label="Patricia Lustre, accueil">Patricia Lustre<span>ARTISTE PEINTRE</span></a><nav class="desktop-nav" aria-label="Navigation principale">{nav}</nav><a class="contact-link" href="/contact/" {"aria-current=page" if active=="contact" else ""}>Parlons d’art</a><button class="menu-toggle" aria-expanded="false" aria-controls="mobile-menu" aria-label="Ouvrir le menu"><span></span><span></span></button>{app_menu}</div><nav id="mobile-menu" aria-label="Navigation mobile" hidden><div class="mobile-nav-inner"><a href="/">Accueil</a>{nav}<a href="/acquerir/">Acquérir une œuvre</a><a href="/contact/">Contact</a><p>Peinture à l’huile · Arbois, Jura</p></div></nav></header>'''
def footer():
 return f'''<footer class="site-footer"><div class="wrap footer-top"><a class="brand footer-brand" href="/">Patricia Lustre<span>LE VIVANT, À FLEUR DE TOILE.</span></a><div><p class="eyebrow">Explorer</p><a href="/oeuvres/">Toutes les œuvres</a><a href="/artiste/">L’artiste & sa démarche</a><a href="/atelier/">L’atelier & les matières</a><a href="/expositions/">Expositions</a><a href="/acquerir/">Acquérir une œuvre</a></div><div><p class="eyebrow">Se rencontrer</p><a href="/contact/">Écrire à Patricia</a><a href="tel:+33668831717">+33 (0)6 68 83 17 17</a>{ext(SOURCES['instagram'],'Instagram','footer-social')}<span>Arbois · Jura · France</span></div></div><div class="wrap footer-bottom"><span>© {2026} Patricia Lustre. Œuvres et photographies protégées.</span><div><a href="/informations/">Informations & crédits</a><a href="/confidentialite/">Confidentialité</a><button class="motion-toggle" type="button" aria-pressed="false">Réduire les animations</button></div></div></footer>'''
def write_page(path,title,description,body,active='',image='/assets/artworks/loeil-de-linstinct.webp',schema=None):
 body=prepare_content(body)
 intro=""
 if path=="/":
  intro,body=body.split("<!-- END FILM HERO -->",1)
 url=BASE+path
 person={'@context':'https://schema.org','@type':'Person','name':'Patricia Lustre','jobTitle':'Artiste peintre','url':BASE,'sameAs':[SOURCES['instagram'],SOURCES['icac']],'image':BASE+'/assets/patricia-lustre.webp','workLocation':{'@type':'Place','name':'Arbois, Jura, France'}}
 schema=schema or person
 room_styles='<link rel="stylesheet" href="/assets/artwork-rooms.css">' if page_kind(path)=='artwork' else ''
 hero_font='<link rel="preload" as="font" href="/assets/fonts/lustre-atelier/lustre-atelier-medium.woff" type="font/woff" crossorigin>' if path=='/' else ''
 body_attrs=f'data-page="{page_kind(path)}"'
 if path=="/": body_attrs+=' data-film-intro="true"'
 if page_kind(path)=='artwork': body_attrs+=f' data-artwork-slug="{e(path.strip("/").split("/")[-1])}"'
 html=f'''<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="site-base-path" content="/"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{e(title)} | Patricia Lustre</title><meta name="description" content="{e(description)}"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#ffffff"><meta name="color-scheme" content="light"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Patricia Lustre"><meta name="apple-mobile-web-app-status-bar-style" content="default"><link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png"><link rel="canonical" href="{url}"><link rel="icon" type="image/svg+xml" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/fonts/fonts.css"><link rel="stylesheet" href="/assets/style.css"><link rel="stylesheet" href="/assets/immersive.css"><link rel="stylesheet" href="/assets/gallery-chat.css"><link rel="stylesheet" href="/assets/mobile-app.css"><link rel="stylesheet" href="/assets/curatorial.css"><link rel="stylesheet" href="/assets/gallery-experience.css"><link rel="stylesheet" href="/assets/biography.css"><link rel="stylesheet" href="/assets/hero-video.css">{room_styles}{hero_font}<meta property="og:type" content="website"><meta property="og:locale" content="fr_FR"><meta property="og:title" content="{e(title)} | Patricia Lustre"><meta property="og:description" content="{e(description)}"><meta property="og:image" content="{BASE+image}"><meta property="og:url" content="{url}"><meta name="twitter:card" content="summary_large_image"><script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script><script src="/assets/site.js" defer></script><script src="/assets/motion.js" defer></script><script src="/assets/gallery-chat.js" defer></script><script src="/assets/mobile-app.js" defer></script><script src="/assets/app-install.js" defer></script><script src="/assets/gallery-viewer.js" defer></script><script src="/assets/art-transitions.js" defer></script>{'<script src="/assets/hero-video.js" defer></script>' if path=="/" else ""}</head><body {body_attrs}><div class="motion-progress" aria-hidden="true"></div>{intro}{header(active,path)}<main id="main" tabindex="-1">{body}</main>{footer()}<div id="motion-root" aria-hidden="true"></div><div id="gallery-chat-root"></div>{mobile_shell(path,ART)}<div id="toast" class="toast" role="status" aria-live="polite"></div></body></html>'''
 dest=OUT/path.strip('/')/'index.html' if path!='/' else OUT/'index.html'
 dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(html)
 PAGES.append({'path':path,'title':title})

def home():
 body=homepage(artwork_image,cards,btn,event_row,contact_band)
 write_page('/','Artiste peintre · Face au vivant','Face au vivant : une exposition numérique des peintures à l’huile de Patricia Lustre. Œuvres, détails de matière et découverte de son atelier à Arbois.',body)

def event_row(day,month,title,detail,url,end):
 return f'<a class="event-row" href="{url}" data-event-end="{end}"><div class="event-date"><strong>{day}</strong><span>{month}</span></div><div class="event-title"><h3>{title}</h3><p>{detail}</p></div><span class="event-action">Découvrir</span></a>'

def gallery():
 ordered=['loeil-de-linstinct','les-joyaux-du-cep','vigilance','loeil-du-silence','au-dela-du-rouge','regard-de-feu','veraison','reflets-dhorizon','lappel-du-majestueux']
 ordered += [a['slug'] for a in ART if a['slug'] not in ordered]
 body=page_head('La galerie','À chaque toile,<br><em>une rencontre.</em>','Des œuvres à parcourir librement, du regard animal aux lumières de la vigne.')
 body+='''<section class="wrap gallery-section" aria-label="Galerie des œuvres"><div class="gallery-tools"><div class="filter-list" role="group" aria-label="Filtrer les œuvres"><button class="filter-button active" data-filter="all" aria-pressed="true"><span class="desktop-label">Toutes les œuvres</span><span class="mobile-label">Tout</span></button><button class="filter-button" data-filter="animal" aria-pressed="false"><span class="desktop-label">Regards animaliers</span><span class="mobile-label">Animaux</span></button><button class="filter-button" data-filter="vigne" aria-pressed="false"><span class="desktop-label">Vigne & lumière</span><span class="mobile-label">Vigne</span></button></div><label class="search-field"><span class="sr-only">Rechercher une œuvre par titre</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg><input type="search" id="art-search" placeholder="Rechercher un titre" autocomplete="off"></label></div><div class="gallery-summary"><span id="gallery-count" role="status" aria-live="polite">40 œuvres</span><span>Peintures originales à l’huile</span></div>'''+cards(ordered,'art-grid gallery-grid')+'''<div id="gallery-empty" hidden><h2>Aucune œuvre ne porte ce titre.</h2><p>Essayez un autre mot ou explorez l’ensemble de la galerie.</p><button class="button dark" id="reset-gallery">Afficher toutes les œuvres</button></div></section>'''+contact_band()
 write_page('/oeuvres/','Les œuvres · Galerie','Explorez 40 œuvres de Patricia Lustre. Filtrez les peintures animalières et les œuvres consacrées au raisin et découvrez chaque tableau.',body,'oeuvres')

def universes():
 from biography import universe_context
 body=page_head('Les univers','Une nature.<br><em>Mille présences.</em>','Le regard d’un animal et la transparence d’un fruit racontent une même fascination pour le vivant.')
 for category,slug,image,title,desc in [('animal','regards-animaliers','loeil-du-silence','Le silence<br>d’un <em>regard.</em>','Les rencontres photographiées au fil des promenades et des voyages deviennent des portraits à l’huile. Patricia s’attarde sur l’œil pour faire sentir un caractère, une émotion et la fragilité du vivant.'),('vigne','vigne-et-lumiere','au-dela-du-rouge','La lumière<br>à même <em>le fruit.</em>','Les promenades dans les vignes d’Arbois et la macrophotographie nourrissent cette série. Transparences, reflets et aspérités du raisin révèlent la richesse d’un sujet familier.')]:
  body+=f'<section class="collection-split wrap"><div class="collection-art">{artwork_image(image,large=True)}</div><div><p class="eyebrow">{LABEL[category]}</p><h2>{title}</h2><p>{desc}</p>{btn("/univers/"+slug+"/","Découvrir les œuvres","outline")}</div></section>'
 body+=contact_band();write_page('/univers/','Les univers artistiques','Les deux univers de Patricia Lustre : la peinture animalière et les détails du raisin, réunis par une attention à la lumière et au vivant.',body,'univers')
 for category,slug,title,img,description in [('animal','regards-animaliers','Regards<br><em>animaliers.</em>','regard-de-feu','Les yeux racontent ce que les mots ne saisissent pas. Une présence, une force, parfois une douceur. Chaque toile invite à regarder l’animal autrement.'),('vigne','vigne-et-lumiere','Vigne &<br><em>lumière.</em>','les-joyaux-du-cep','Tout commence dans les vignes du Jura. Un reflet traverse la peau du fruit, une couleur change, une grappe devient un paysage. L’huile en révèle chaque nuance.')]:
  works=[a['slug'] for a in ART if a['category']==category]
  body=f'<section class="collection-hero wrap"><div><p class="eyebrow">Les univers de Patricia Lustre</p><h1>{title}</h1><p class="lead">{description}</p><a class="text-link" href="#collection">Parcourir les {len(works)} œuvres</a></div><div>{artwork_image(img,large=True,eager=True)}</div></section>'
  body+=universe_context(category,ext,SOURCES)
  body+=f'<section id="collection" class="section wrap"><div class="section-heading"><h2>Les <em>œuvres.</em></h2><span class="muted">{len(works)} peintures à l’huile</span></div>'+cards(works)+f'</section><div class="wrap cross-universe"><p>Un autre regard sur la nature.</p>{btn("/univers/"+("vigne-et-lumiere" if category=="animal" else "regards-animaliers")+"/","Découvrir "+("la vigne" if category=="animal" else "les regards animaliers"),"outline")}</div>'+contact_band()
  write_page('/univers/'+slug+'/',LABEL[category],description,body,'univers',BY[img]['image'])

def saved():
 body=page_head('Votre galerie personnelle','Vos favoris.','Les œuvres que vous souhaitez retrouver, ici, sur cet appareil.')
 body+=f'''<section class="wrap app-saved-section" data-saved-view><div class="app-saved-toolbar"><p data-saved-summary role="status" aria-live="polite">Votre sélection</p><button type="button" class="text-link" data-clear-saved hidden>Tout retirer</button></div><div class="app-saved-empty" data-saved-empty hidden><div class="app-empty-icon">{app_icon('heart')}</div><h2>Gardez une émotion.</h2><p>Touchez le cœur d’une œuvre pour la retrouver ici, au fil de vos visites.</p>{btn('/oeuvres/','Explorer les œuvres')}<p class="small-note">Votre sélection reste sur cet appareil, sans créer de compte.</p></div>'''
 body+=cards([a['slug'] for a in ART],'art-grid saved-grid').replace('class="art-grid saved-grid"','class="art-grid saved-grid" data-saved-grid hidden',1)
 body+='''<noscript><p>Activez JavaScript pour enregistrer et retrouver vos œuvres favorites sur cet appareil.</p><a href="/oeuvres/" class="text-link">Découvrir toutes les œuvres</a></noscript></section>'''
 write_page('/favoris/','Vos favoris · Votre galerie personnelle','Retrouvez votre sélection personnelle parmi les peintures de Patricia Lustre. Des œuvres enregistrées sur votre appareil, sans compte.',body,'oeuvres')

def artist():
 from biography import artist_body
 body=artist_body(artist_opening,artwork_image,btn,ext,SOURCES,contact_band)
 write_page('/artiste/','L’artiste · Parcours et démarche','De la peinture transmise par sa grand-mère au tournant de la Percée du Vin Jaune en 2024 : découvrez le parcours de Patricia Lustre, artiste peintre à Arbois.',body,'artiste','/assets/patricia-lustre.webp')

def atelier():
 from biography import atelier_body
 body=page_head('Dans l’atelier','Regarder.<br>Peindre.<br>Faire apparaître.','Une photographie, le grain d’une toile, la précision du pinceau. Découvrez comment Patricia prolonge ses rencontres avec le vivant par la peinture.')
 body+=atelier_body(artwork_image,btn,ext,SOURCES,contact_band)
 write_page('/atelier/','L’atelier · Du regard à la matière','Le travail de Patricia Lustre : observation, photographie, peinture à l’huile, lin naturel et papier. Une recherche patiente de la lumière et du détail.',body,'artiste','/assets/patricia-lustre.webp')

EVENTS=[
 {'slug':'animal-art-bruxelles-2027','title':'Animal Art Bruxelles','kicker':'Salon international d’art animalier','date':'12–14 mars 2027','start':'2027-03-12','end':'2027-03-14','place':'Bruxelles, Belgique','img':'loeil-de-linstinct','description':'Patricia Lustre fait partie de la sélection officielle de l’édition 2027 du salon Animal Art Bruxelles. Une occasion de découvrir sa peinture au milieu d’un ensemble d’artistes consacrant leur travail au monde animal.','source':SOURCES['animal'],'info':SOURCES['animal_info'],'notes':'L’avant-première du 11 mars et le vernissage du 12 mars sont accessibles sur invitation personnelle. Consultez les conditions d’accès et les informations actualisées auprès de l’organisateur.'},
 {'slug':'fina-2027','title':'Festival Inter’Nature<br>du Haut-Jura','kicker':'Coup de cœur du festival','date':'2–4 avril 2027','start':'2027-04-02','end':'2027-04-04','place':'Saint-Claude, Jura','img':'vigilance','description':'Pour son édition 2027, le Festival Inter’Nature du Haut-Jura met Patricia Lustre à l’honneur comme « Coup de cœur ». Son exposition de peinture animalière propose une rencontre avec le vivant, à travers des œuvres nées de ses promenades et de ses voyages.','source':SOURCES['fina'],'info':SOURCES['fina_info'],'notes':'Horaires annoncés : vendredi 13h30–18h15, samedi 9h–19h, dimanche 9h–18h. Le site du festival détaille les lieux d’exposition et les conditions d’accès.'}
]
def exhibitions():
 body=page_head('Expositions & rencontres','Sortir de l’atelier.<br><em>Partager le regard.</em>','Les prochains rendez-vous pour découvrir les peintures de Patricia Lustre et prendre le temps de les regarder de près.')
 body+='<section class="wrap section-topless"><div class="section-heading"><h2>À <em>venir.</em></h2><span class="muted">2027</span></div><div class="event-grid">'
 for ev in EVENTS:
  body+=f'<article class="event-card" data-event-end="{ev["end"]}"><a href="/expositions/{ev["slug"]}/"><div class="event-card-image">{artwork_image(ev["img"],large=True)}<span class="date-tag">{ev["date"]}</span></div><p class="eyebrow">{ev["kicker"]}</p><h3>{ev["title"]}</h3><p>{ev["place"]}</p><span class="text-link">Découvrir l’exposition</span></a></article>'
 body+='</div></section><section class="archive-section"><div class="wrap"><div class="section-heading"><div><p class="eyebrow">Au fil des rencontres</p><h2>Les expositions <em>passées.</em></h2></div></div><div class="archive-list">'
 for date,title,place in [('Août 2026','Exposition à Arbois','Caves de l’hôtel de ville · Jura'),('2026','Galerie Quai des Artistes','Nuits-Saint-Georges · Côte-d’Or'),('Mars 2026','Salon de la chasse et de la faune sauvage','Mantes-la-Jolie · Yvelines'),('Décembre 2025','Animal’Art','Salbris · Loir-et-Cher'),('Novembre–décembre 2025','Saline royale','Arc-et-Senans · Doubs'),('Novembre 2025','Chapelle des Carmélites','Exposition organisée par le Lions Club · Dole')]:
  body+=f'<div class="archive-row"><span>{date}</span><div><h3>{title}</h3><p>{place}</p></div><span class="archive-label">Exposition passée</span></div>'
 body+='</div></div></section>'+contact_band();write_page('/expositions/','Expositions · Agenda et archives','Les prochaines expositions de Patricia Lustre : Animal Art Bruxelles et Festival Inter’Nature du Haut-Jura en 2027. Retrouvez aussi les archives.',body,'expositions')
 for ev in EVENTS:
  clean=re.sub('<[^>]+>',' ',ev['title'])
  body=f'<div class="wrap breadcrumbs"><a href="/expositions/">Les expositions</a><span>/</span><span>{clean}</span></div><section class="event-detail wrap"><div>{artwork_image(ev["img"],large=True,eager=True)}<p class="image-credit">Une œuvre de Patricia Lustre, pour découvrir son univers.</p></div><div><p class="eyebrow">{ev["kicker"]}</p><h1>{ev["title"]}</h1><p class="event-detail-date">{ev["date"]}</p><p class="event-place">{ev["place"]}</p><p>{ev["description"]}</p><div class="practical"><h2>Préparer votre visite</h2><p>{ev["notes"]}</p></div>{ext(ev["info"],"Informations de l’organisateur","button dark")}<a class="text-link calendar-link" href="/assets/{ev["slug"]}.ics" download>Ajouter à mon calendrier</a><p class="small-note">{ext(ev["source"],"Patricia sur le site de l’événement")}</p></div></section>'+contact_band()
  schema={'@context':'https://schema.org','@type':'ExhibitionEvent','name':clean,'startDate':ev['start'],'endDate':ev['end'],'eventStatus':'https://schema.org/EventScheduled','eventAttendanceMode':'https://schema.org/OfflineEventAttendanceMode','location':{'@type':'Place','name':ev['place']},'performer':{'@type':'Person','name':'Patricia Lustre'},'url':BASE+'/expositions/'+ev['slug']+'/','image':BASE+BY[ev['img']]['image']}
  write_page('/expositions/'+ev['slug']+'/',clean+' · '+ev['date'],ev['description'],body,'expositions',BY[ev['img']]['image'],schema)
  from datetime import date,timedelta
  end=(date.fromisoformat(ev['end'])+timedelta(days=1)).strftime('%Y%m%d')
  ics='\r\n'.join(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Patricia Lustre//Expositions//FR','BEGIN:VEVENT','UID:'+ev['slug']+'@patricialustre.fr','DTSTAMP:20261124T120000Z','DTSTART;VALUE=DATE:'+ev['start'].replace('-',''),'DTEND;VALUE=DATE:'+end,'SUMMARY:Patricia Lustre - '+clean.replace(',','\\,'),'LOCATION:'+ev['place'].replace(',','\\,'),'URL:'+ev['info'],'END:VEVENT','END:VCALENDAR',''])
  (OUT/'assets'/f'{ev["slug"]}.ics').write_bytes(ics.encode('utf-8'))

def details():
 for a in ART:
  body=detail_body(a, ART, artwork_image, cards, btn)
  description=STORIES.get(a['slug'],{}).get('deck',f"{a['title']}, {a['technique'].lower()}, {a['dimensions']}. Une œuvre originale de Patricia Lustre à découvrir en détail.")
  schema={'@context':'https://schema.org','@type':'VisualArtwork','name':a['title'],'description':description,'creator':{'@type':'Person','name':'Patricia Lustre'},'artMedium':a['technique'],'image':BASE+a['image'],'url':BASE+'/oeuvres/'+a['slug']+'/'}
  write_page('/oeuvres/'+a['slug']+'/',a['title'],description,body,'oeuvres',a['image'],schema)

def acquire():
 body=page_head('Acquérir une œuvre','Une émotion.<br><em>Une place chez vous.</em>','Une œuvre vous accompagne longtemps. Prenons le temps de parler de celle qui vous attire.')
 body=f'''{body}<section class="acquire-split wrap"><div>{artwork_image('lelue',large=True,eager=True)}<p class="image-credit">L’Elue · Huile sur toile de lin naturel · 130 × 97 cm</p></div><div><h2>Un échange direct<br><em>avec l’artiste.</em></h2><p>La galerie présente le travail de Patricia dans son ensemble. Certaines toiles ont déjà rejoint une collection ; d’autres peuvent être disponibles.</p><p>Le plus simple est de lui indiquer le titre de l’œuvre qui vous intéresse. Elle pourra vous renseigner sur sa disponibilité, son prix et les modalités d’acquisition.</p>{btn('/oeuvres/','Choisir une œuvre','outline')}{btn('/contact/','Contacter Patricia')}</div></section><section class="faq-section wrap section"><div><p class="eyebrow">Vos questions</p><h2>Avant de<br><em>se décider.</em></h2></div><div class="faq-list"><details open><summary>Comment savoir si une œuvre est disponible ?</summary><p>Ouvrez sa fiche et choisissez « Se renseigner sur cette œuvre ». Son titre est repris dans votre demande. Patricia vous confirmera sa disponibilité.</p></details><details><summary>Où puis-je voir les peintures ?</summary><p>La page Expositions présente les rendez-vous annoncés. Pour voir une œuvre en particulier ou envisager une rencontre à Arbois, contactez Patricia au préalable.</p><a href="/expositions/" class="text-link">Voir les expositions</a></details><details><summary>Pourquoi les prix ne figurent-ils pas dans la galerie ?</summary><p>Le prix et la disponibilité sont communiqués directement par l’artiste. La cotation i-CAC constitue un repère distinct, consultable sur sa fiche officielle.</p>{ext(SOURCES['icac'],'Consulter la fiche i-CAC')}</details><details><summary>Puis-je demander un projet particulier ?</summary><p>Présentez votre idée à Patricia pour savoir si elle peut y répondre. Le sujet, le format, le délai et les conditions se discutent directement avec elle.</p></details><details><summary>Comment organiser la remise ou l’expédition ?</summary><p>Précisez votre lieu de résidence dans votre demande. Les possibilités, les conditions et les éventuels frais sont à convenir avec Patricia avant toute acquisition.</p></details></div></section>{contact_band()}'''
 body=body.replace('<details><summary>Puis-je demander un projet particulier ?', '<details><summary>Quels supports Patricia utilise-t-elle ?</summary><p>Patricia peint à l’huile sur toile de lin naturel pour les grands formats, et sur papier spécial huile pour les petits formats. La technique et les dimensions sont indiquées sur chaque fiche d’œuvre.</p><a href="/atelier/" class="text-link">Découvrir les supports et le travail à l’atelier</a></details><details><summary>Puis-je demander un projet particulier ?',1)
 write_page('/acquerir/','Acquérir une œuvre','Vous souhaitez acquérir une peinture de Patricia Lustre ? Découvrez comment échanger avec l’artiste sur la disponibilité, le prix et les modalités.',body,'oeuvres')

def contact():
 body=page_head('Entrons en conversation','Parlons<br><em>d’art.</em>','Une œuvre, une exposition, un projet. Patricia sera heureuse de découvrir ce qui vous amène.')
 options=''.join(f'<option value="{e(a["title"])}">' for a in ART)
 body=f'''{body}<section class="contact-layout wrap"><div class="contact-details"><p class="eyebrow">Patricia Lustre · Arbois</p><a class="contact-email" href="mailto:{MAIL}">{MAIL}</a><a class="contact-phone" href="tel:+33668831717">+33 (0)6 68 83 17 17</a><div class="contact-address"><h2>Au cœur du Jura</h2><p>41, rue de l’Hôpital<br>39600 Arbois · France</p><p class="small-note">Pour organiser une rencontre, prenez contact avant de vous déplacer.</p></div><div class="social-block"><p class="eyebrow">Au fil de l’atelier</p>{ext(SOURCES['instagram'],'Suivre Patricia sur Instagram')}</div><div class="contact-mini-art">{artwork_image('palette-naturelle')}</div></div><form id="contact-form" class="contact-form"><div class="contact-work-context" data-contact-work-context hidden><img alt="" width="76" height="90"><div><p>Votre demande concerne</p><h3></h3><p data-contact-work-format></p><a href="/oeuvres/">Revoir l’œuvre</a></div></div><h2>Votre <em>message.</em></h2><p class="form-intro">Préparez votre demande ici, puis envoyez-la depuis votre messagerie.</p><div class="field-row"><div class="field"><label for="name">Votre nom <span>(obligatoire)</span></label><input id="name" name="name" autocomplete="name" required maxlength="120"></div><div class="field"><label for="email">Votre e-mail <span>(obligatoire)</span></label><input id="email" name="email" type="email" autocomplete="email" required maxlength="160"></div></div><div class="field"><label for="subject">Votre demande</label><div class="select-wrap"><select id="subject" name="subject"><option>Renseignements sur une œuvre</option><option>Rencontre ou exposition</option><option>Projet particulier</option><option>Autre demande</option></select></div></div><div class="field"><label for="work">Une œuvre en particulier <span>(facultatif)</span></label><input id="work" name="work" list="work-list" placeholder="Le titre de l’œuvre" maxlength="160"><datalist id="work-list">{options}</datalist></div><div class="field"><label for="message">Votre message <span>(obligatoire)</span></label><textarea id="message" name="message" rows="5" required minlength="10" maxlength="3000" placeholder="Ce qui vous plaît, ce que vous souhaitez savoir…"></textarea></div><button class="button dark" type="submit">Préparer mon e-mail</button><p class="small-note">Aucun message n’est envoyé automatiquement. Ces informations restent dans votre navigateur jusqu’à l’ouverture de votre messagerie.</p><div class="mail-ready" id="mail-ready" hidden tabindex="-1"><h3>Votre message est prêt.</h3><p>Ouvrez votre messagerie pour le relire et l’envoyer à Patricia.</p><div class="mail-actions"><a id="mailto-link" class="button dark" href="mailto:{MAIL}">Ouvrir ma messagerie</a><button class="button outline" id="copy-message" type="button">Copier le message</button></div><details><summary>Afficher le message préparé</summary><pre id="message-preview"></pre></details></div></form></section>'''
 body+='<script type="application/json" id="contact-artwork-catalog">'+json.dumps([{k:a[k] for k in ['slug','title','thumbnail','dimensions']} for a in ART],ensure_ascii=False).replace('<','\\u003c')+'</script>'
 write_page('/contact/','Contact · Échanger avec Patricia','Contactez Patricia Lustre à Arbois : une œuvre, une exposition ou un projet. Téléphone, e-mail et préparation de votre message.',body,'contact')

def info():
 from biography import information_body
 body=page_head('Informations','L’artiste &<br>les références.')+information_body(MAIL,ext,SOURCES)
 write_page('/informations/','Informations et crédits','Informations sur Patricia Lustre, sources du catalogue, crédits des œuvres et présentation de cette proposition de refonte.',body)
 body=page_head('Vie privée','Une visite<br><em>en toute simplicité.</em>')+f'''<section class="wrap prose narrow"><h2>Les informations que vous saisissez</h2><p>Le formulaire de contact vous aide à préparer un e-mail. Son contenu reste dans la page : il n’est pas transmis à un serveur par le formulaire. Le bouton « Ouvrir ma messagerie » prépare un message dans votre logiciel de messagerie. Vous choisissez ensuite de l’envoyer.</p><h2>Le guide de galerie, sans IA</h2><p>Le guide fonctionne dans votre navigateur, à partir de réponses rédigées, des fiches d’œuvres et des textes du site. Il ne fait appel à aucun modèle d’intelligence artificielle. Vos questions et les réponses restent dans la mémoire de la page : elles ne sont pas envoyées au serveur ni à un service externe et ne sont pas enregistrées durablement. Le bouton « Nouvelle conversation » permet de les effacer.</p><p>Les lectures artistiques sont des propositions de médiation, distinctes des informations documentées et de la parole personnelle de Patricia. Pour un prix, une disponibilité ou une demande particulière, contactez l’artiste.</p><h2>Vos œuvres favorites</h2><p>Les favoris sont conservés uniquement dans le stockage local de votre navigateur sur cet appareil. Aucun compte n’est nécessaire et cette sélection n’est transmise à aucun serveur. Vous pouvez retirer une œuvre avec le cœur ou vider la sélection depuis la page Favoris. Effacer les données du navigateur supprime également les favoris.</p><h2>Reprendre votre visite</h2><p>La dernière œuvre consultée est mémorisée dans cet onglet pendant la visite, afin de proposer « Reprendre la visite » dans le menu. Cette information reste sur votre appareil et n’est pas transmise.</p><h2>Partager une œuvre</h2><p>Le bouton de partage ouvre les options proposées par votre appareil ou copie le lien vers l’œuvre. Vous choisissez vous-même son destinataire et confirmez l’envoi dans l’application concernée.</p><h2>Vos préférences d’animation</h2><p>Vous pouvez réduire les animations depuis le pied de page. Ce choix est conservé uniquement dans le stockage local de votre navigateur. La préférence de réduction des animations de votre appareil reste prioritaire.</p><h2>Le bouton de copie</h2><p>Le bouton « Copier le message » place votre texte dans le presse-papiers de votre appareil, après votre action.</p><h2>Navigation et services externes</h2><p>Aucun outil de mesure d’audience, pixel publicitaire ou contenu Instagram intégré n’est ajouté au site. Les polices et les images sont servies avec le site. Les liens vers Instagram, i-CAC et les organisateurs d’expositions ouvrent des services externes, dont les propres règles s’appliquent.</p><h2>Accès à l’aperçu</h2><p>L’accès à cette proposition peut nécessiter l’authentification prévue par la plateforme d’hébergement. Celle-ci traite les données techniques nécessaires à son fonctionnement selon ses propres conditions.</p><h2>Écrire à Patricia</h2><p>Pour toute question relative aux échanges envoyés à l’artiste : <a href="mailto:{MAIL}">{MAIL}</a>.</p></section>'''
 write_page('/confidentialite/','Confidentialité','Informations sur le formulaire de contact, la navigation et les services externes de cette proposition de site.',body)

home();gallery();saved();universes();artist();atelier();exhibitions();details();acquire();contact();info()
write_page('/404/','Cette page n’existe pas','Retrouvez la galerie de Patricia Lustre.',page_head('Une autre direction','Cette page<br><em>s’est échappée.</em>','Retrouvez les œuvres de Patricia et poursuivez votre visite.',btn('/oeuvres/','Retour à la galerie')))
(OUT/'404.html').write_text((OUT/'404/index.html').read_text())
(OUT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+BASE+p['path']+'</loc></url>' for p in PAGES if p['path']!='/404/')+'</urlset>')
(OUT/'robots.txt').write_text('User-agent: *\nDisallow: /\n')
(ROOT/'research/pages.json').write_text(json.dumps(PAGES,ensure_ascii=False,indent=2))
print(f'Generated {len(PAGES)-1} pages + 404; {len(ART)} artwork detail pages.')
