"""Contemporary gallery art direction. Existing catalogue remains canonical."""
import re
from mobile_app import mobile_home_shortcuts, mobile_visit_card


def lines(items, tag='h1', cls=''):
    return f'<{tag} class="{cls}">'+' '.join(f'<span class="reveal-line"><span data-reveal="line" data-delay="{i*.1:.1f}">{s}</span></span>' for i,s in enumerate(items))+f'</{tag}>'


def contact_panel(btn):
    return f'''<section class="contact-band gallery-contact"><div class="wrap contact-band-inner"><div><p class="eyebrow" data-reveal="up">Prolongeons la rencontre</p><h2 data-reveal="up">Une œuvre<br> vous retient&nbsp;?</h2></div><div class="contact-action" data-reveal="up" data-delay="0.12"><p>Une question, une émotion,<br> une envie de voir de plus près.</p>{btn('/contact/','Échanger avec Patricia')}</div></div></section>'''


def page_heading(kicker, title, text='', extra=''):
    clean=re.sub(r'</?em>', '', title)
    return f'''<section class="page-heading editorial-heading wrap"><p class="eyebrow" data-reveal="up">{kicker}</p><h1 data-reveal="up" data-delay="0.08">{clean}</h1><div class="editorial-heading-bottom" data-reveal="up" data-delay="0.16">{f'<p class="lead">{text}</p>' if text else ''}{extra}</div></section>'''


def creation_journey(image, btn):
    return f'''<section class="creation-experience" data-journey aria-label="Du regard à la toile">
      <div class="journey-sticky">
        <div class="journey-cards">
        <article id="observer" class="journey-chapter" data-journey-step="0">
          <figure class="journey-media observation-media">{image('reflets-dhorizon',large=True)}<figcaption>Reflets d’horizon · Détail de l’œuvre</figcaption></figure>
          <div class="journey-copy"><p class="eyebrow">Le regard</p><h2>Tout commence<br> par l’attention.</h2><p>Un œil, un reflet, une présence. Patricia s’attarde sur ce que l’on ne voit pas toujours au premier regard.</p><p>Les animaux et les vignes du Jura nourrissent cette même envie : se rapprocher du vivant.</p><a class="text-link" href="/univers/">Explorer ses inspirations</a></div>
        </article>
        <article id="peindre" class="journey-chapter" data-journey-step="1">
          <figure class="journey-media studio-media"><img src="/assets/patricia-lustre.webp" width="1050" height="1400" loading="lazy" decoding="async" alt="Patricia Lustre peignant le regard d’un zèbre dans son atelier"><figcaption>Patricia Lustre, au travail dans l’atelier</figcaption></figure>
          <div class="journey-copy"><p class="eyebrow">Le geste</p><h2>Laisser le temps<br> à la matière.</h2><p>L’huile, le lin naturel, la précision du pinceau. Touche après touche, les nuances construisent une peau, un pelage, une lumière.</p><p>Une peinture patiente, attentive à ce détail qui rend une présence sensible.</p><a class="text-link" href="/artiste/">Entrer dans l’atelier</a></div>
        </article>
        <article id="rencontrer" class="journey-chapter" data-journey-step="2">
          <figure class="journey-media final-media"><a href="/oeuvres/vigilance/" aria-label="Découvrir l’œuvre Vigilance">{image('vigilance',large=True)}</a><figcaption>Vigilance · Huile sur lin naturel · 120 × 120 cm</figcaption></figure>
          <div class="journey-copy"><p class="eyebrow">La rencontre</p><h2>La peinture<br> devient présence.</h2><p>Le regard quitte l’atelier. Face à la toile, une autre rencontre commence : la vôtre.</p><p>Découvrez les œuvres dans leur intégralité, leurs matières et leurs formats.</p>{btn('/oeuvres/vigilance/','Découvrir Vigilance')}<a class="text-link" href="/oeuvres/">Parcourir toute la galerie</a></div>
        </article>
        </div>
        <nav class="journey-navigation" aria-label="Les étapes de la création"><div class="journey-navigation-top"><span class="journey-current" aria-live="off">Observer</span><span>Du regard à la toile</span></div><div class="journey-track" aria-hidden="true"><span class="journey-line"></span></div><div class="journey-steps"><a class="journey-step-link" data-step-link="0" href="#observer">Observer</a><a class="journey-step-link" data-step-link="1" href="#peindre">Peindre</a><a class="journey-step-link" data-step-link="2" href="#rencontrer">Rencontrer</a></div></nav>
      </div>
    </section>'''


def homepage(image, cards, btn, event_row, contact_band):
    return f'''<section class="museum-hero" data-motion-scene>
      <div class="museum-heading wrap"><p class="eyebrow" data-reveal="up">Patricia Lustre · Artiste peintre · Arbois</p><div class="museum-title-row">{lines(['L’art de voir','le vivant.'],cls='museum-title')}<div class="museum-introduction" data-reveal="up" data-delay="0.24"><p>Une présence à saisir.<br> Une lumière à retenir.<br> Une rencontre à prolonger.</p>{btn('#creation','Suivre la création')}<a class="text-link" href="/oeuvres/">Découvrir les œuvres</a></div></div></div>
      <figure class="hero-cinema"><div class="cinema-reveal" data-reveal="image"><div class="cinema-crop">{image('loeil-de-linstinct',cls='cinema-image',large=True,eager=True).replace('<img ', '<img data-parallax="-85" data-parallax-scale="1.08" ',1)}</div></div><figcaption><span>L’œil de l’instinct</span><span>Huile sur lin · 120 × 120 cm</span><a href="/oeuvres/loeil-de-linstinct/">Voir l’œuvre</a></figcaption></figure>
      <div class="museum-afterline wrap"><span>Peintures originales à l’huile</span><span>Regards animaliers & lumières de la vigne</span></div>
    </section>
    {mobile_home_shortcuts()}

    <section id="creation" class="process-intro wrap"><p class="eyebrow" data-reveal="up">Au commencement de chaque œuvre</p><div class="process-intro-grid">{lines(['Du regard','à la toile.'],'h2','process-title')}<div data-reveal="up" data-delay="0.16"><p>Observer ce qui vit.<br> Prendre le temps de le peindre.<br> Et vous inviter à le rencontrer.</p><span class="scroll-invitation">Un parcours au fil de la création</span></div></div></section>
    {creation_journey(image,btn)}

    <section class="light-study" data-motion-scene aria-labelledby="light-title"><div class="light-study-image">{image('au-dela-du-rouge',large=True).replace('<img ', '<img data-parallax="-95" data-parallax-scale="1.1" ',1)}</div><div class="light-study-shade"></div><div class="light-study-copy wrap"><p class="eyebrow" data-reveal="up">L’autre versant du vivant</p><h2 id="light-title" data-reveal="up">La lumière<br> à même le fruit.</h2><p data-reveal="up" data-delay="0.1">Dans un grain de raisin,<br> tout un paysage à regarder.</p><a class="button light" data-reveal="up" data-delay="0.2" href="/univers/vigne-et-lumiere/">Découvrir Vigne & lumière</a></div><span class="light-study-credit">Au delà du rouge · Détail de l’œuvre</span></section>

    {mobile_visit_card()}
    <section class="curated-gallery wrap section"><div class="section-heading"><div><p class="eyebrow" data-reveal="up">Une sélection dans l’atelier</p><h2 data-reveal="up">L’émotion,<br> en face à face.</h2></div><p class="curation-intro" data-reveal="up" data-delay="0.1">Des regards qui nous retiennent.<br> Des matières qui prennent vie.<br> Prenez le temps d’une œuvre.</p></div>{cards(['loeil-du-silence','les-joyaux-du-cep','lappel-du-majestueux','reflets-dhorizon'],'art-grid curated-grid')}<div class="curated-footer" data-reveal="up"><p>40 œuvres, deux univers,<br> une même attention au vivant.</p>{btn('/oeuvres/','Entrer dans la galerie','outline')}</div></section>

    <section class="universe-index wrap"><p class="eyebrow" data-reveal="up">Poursuivre l’exploration</p><a class="universe-index-row" href="/univers/regards-animaliers/" data-reveal="up"><h2>Regards animaliers</h2><span>28 œuvres</span><div>{image('regard-de-feu')}</div></a><a class="universe-index-row" href="/univers/vigne-et-lumiere/" data-reveal="up"><h2>Vigne & lumière</h2><span>12 œuvres</span><div>{image('veraison')}</div></a></section>

    <section class="section exhibitions-teaser"><div class="wrap"><div class="section-heading"><div><p class="eyebrow" data-reveal="up">Hors de l’atelier</p><h2 data-reveal="up">Les prochains<br> rendez-vous.</h2></div><a class="text-link" href="/expositions/" data-reveal="up">Toutes les expositions</a></div>{event_row('12–14','MARS 2027','Animal Art Bruxelles','Salon international d’art animalier · Belgique','/expositions/animal-art-bruxelles-2027/','2027-03-14')}{event_row('02–04','AVRIL 2027','Festival Inter’Nature','Coup de cœur du festival · Saint-Claude, Jura','/expositions/fina-2027/','2027-04-04')}</div></section>{contact_band()}'''


def artist_opening():
    return f'''<section class="artist-intro-v4 wrap" data-motion-scene><div class="artist-intro-heading"><p class="eyebrow" data-reveal="up">Patricia Lustre · Artiste peintre</p>{lines(['Une attention','au monde.'])}<p class="lead" data-reveal="up" data-delay="0.16">La campagne jurassienne pour horizon.<br> La peinture pour se rapprocher du vivant.</p><a class="text-link" href="/atelier/" data-reveal="up" data-delay="0.22">Découvrir le travail à l’atelier</a></div><figure class="artist-intro-photo"><div data-reveal="image"><img src="/assets/patricia-lustre.webp" srcset="/assets/patricia-lustre.webp 1050w, /assets/editorial/patricia-au-travail.jpeg 1920w" sizes="(max-width: 800px) 92vw, 52vw" width="1050" height="1400" alt="Patricia Lustre dans son atelier, au travail sur le regard d’un zèbre" fetchpriority="high" data-parallax="-35" data-parallax-scale="1.04"></div><figcaption>Dans l’atelier de Patricia, à Arbois.</figcaption></figure></section>'''


def prepare_content(body):
    # A single typeface, style and weight throughout each title.
    def plain_heading(match):
        content=re.sub(r'</?em\b[^>]*>', '', match.group(3))
        return f'<{match.group(1)}{match.group(2) or ""}>{content}</{match.group(1)}>'
    body=re.sub(r'<(h[1-3])(\s[^>]*)?>(.*?)</\1>', plain_heading, body, flags=re.S)
    # Existing interior sections get consistent entrances without replacing content.
    for cls in ['event-row','artist-story','collection-split','material-inner','certification','event-card','archive-row','acquire-split','faq-section','art-detail-info','contact-details','contact-form']:
        body=re.sub(r'class="('+re.escape(cls)+r'(?: [^"]*)?)"(?! data-reveal)', r'class="\1" data-reveal="up"', body)
    return body
