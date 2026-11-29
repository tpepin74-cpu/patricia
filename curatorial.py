"""An immersive film opens the exhibition; the original artworks follow."""
from html import escape


def featured_image(image, slug, **kwargs):
    return image(slug, **kwargs)


def homepage(image, cards, btn, event_row, contact_band):
    selected = cards(['loeil-du-silence', 'les-joyaux-du-cep', 'lelue', 'lappel-du-majestueux', 'vigilance', 'veraison'], 'art-grid curatorial-hang')
    return f'''
    <section class="film-hero" data-hero-film aria-labelledby="film-hero-title">
      <picture class="film-hero-poster" aria-hidden="true">
        <source media="(orientation: portrait)" srcset="/assets/video/patricia-hero-poster-mobile.webp">
        <img src="/assets/video/patricia-hero-poster.webp" width="1920" height="1080" alt="" fetchpriority="high" decoding="async">
      </picture>
      <video class="film-hero-video" data-hero-video autoplay muted loop playsinline preload="none" poster="/assets/video/patricia-hero-poster.webp" width="1920" height="1080" aria-hidden="true"
        data-desktop-src="/assets/video/patricia-hero-22s.mp4" data-mobile-src="/assets/video/patricia-hero-22s-mobile.mp4" data-light-start="16.125" data-light-end="21.25"
        data-desktop-poster="/assets/video/patricia-hero-poster.webp" data-mobile-poster="/assets/video/patricia-hero-poster-mobile.webp"></video>
      <button class="film-hero-toggle" data-hero-toggle type="button" aria-label="Mettre le film en pause"><span class="sr-only">Film de 22 secondes, sans son. La nature, le regard animal, le geste de Patricia et ses tableaux.</span></button>
      <div class="film-hero-signature">
        <h1 id="film-hero-title" class="film-hero-name" aria-label="Patricia Lustre"><span class="film-hero-word">Patric<span class="film-pigment">i</span>a</span> <span class="film-hero-word">Lustre</span></h1>
        <p class="film-hero-role">ARTISTE PEINTRE</p>
        <p class="film-hero-caption">Peintures originales à l’huile</p>
      </div>
      <a class="film-hero-scroll" href="#creation" aria-label="Défiler pour découvrir les œuvres de Patricia">
        <svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 3v25M4 20l8 8 8-8"/></svg>
      </a>
    </section>
    <!-- END FILM HERO -->

    <div class="curatorial-colophon wrap"><span>Peintures originales à l’huile</span><span>Arbois, Jura</span><a href="/artiste/">Le regard de Patricia Lustre</a></div>

    <section id="creation" class="curatorial-intro wrap">
      <p class="eyebrow" data-reveal="up">Au plus près du vivant</p>
      <div><h2 data-reveal="up">Regarder longtemps.<br>Voir autrement.</h2>
      <p data-reveal="up" data-delay="0.12">Marcher, observer, photographier. Puis retrouver au pinceau ce qui a retenu le regard : un animal, la transparence d’un raisin, un fragment du paysage jurassien.</p><a class="text-link" href="/atelier/" data-reveal="up">Du premier regard à la peinture</a></div>
    </section>

    <section id="observer" class="curatorial-matter wrap" aria-labelledby="matter-title" data-motion-scene>
      <figure class="curatorial-matter-main" data-reveal="image"><a href="/oeuvres/veraison/" aria-label="Voir Véraison dans son intégralité"><div class="curatorial-crop">{image('veraison', large=True).replace('<img ', '<img data-parallax="-45" data-parallax-scale="1.04" ', 1)}</div></a><figcaption>Véraison · Détail de l’œuvre</figcaption></figure>
      <div class="curatorial-matter-copy"><p class="eyebrow" data-reveal="up">La lumière & la matière</p><h2 id="matter-title" data-reveal="up">À fleur<br> de toile.</h2><p data-reveal="up" data-delay="0.1">Le lin reste visible. L’huile capte un reflet, dessine une ride, traverse la peau du fruit. Le regard s’attarde sur ce qui semblait infime.</p><a class="text-link" href="/univers/vigne-et-lumiere/" data-reveal="up" data-delay="0.16">Explorer Vigne & lumière</a></div>
      <figure class="curatorial-matter-detail" data-reveal="image"><a href="/oeuvres/loeil-du-silence/" aria-label="Voir L’œil du silence"><div><img src="/assets/editorial/loeil-du-silence-hd.jpeg" width="1920" height="1391" loading="lazy" decoding="async" alt="Détail de l’œil et des plis de la peau dans L’œil du silence, peinture de Patricia Lustre"></div></a><figcaption>L’œil du silence · Détail de l’œuvre</figcaption></figure>
      <p class="curatorial-matter-note" data-reveal="up">Deux univers.<br>Une même attention.</p>
    </section>

    <section id="peindre" class="curatorial-studio" aria-labelledby="studio-title" data-motion-scene>
      <div class="curatorial-studio-inner wrap">
        <div class="curatorial-studio-copy"><p class="eyebrow" data-reveal="up">Dans l’atelier, à Arbois</p><h2 id="studio-title" data-reveal="up">Le temps<br>du geste.</h2><p data-reveal="up">Sa grand-mère lui transmet la peinture sur soie, puis lui offre ses premières huiles à quinze ans. Patricia poursuit cet apprentissage en autodidacte, au rythme des détails et de la lumière.</p><blockquote data-reveal="up">« Mon médium de prédilection est la peinture à l’huile sur toile de lin naturel »</blockquote><p class="curatorial-quote-credit" data-reveal="up">Patricia Lustre<br><a href="https://www.fina-hautjura.fr/edition-2027-patricia-lustre/" target="_blank" rel="noopener noreferrer">Extrait de sa présentation au Festival Inter’Nature<span class="sr-only"> (nouvel onglet)</span></a></p><a class="text-link" href="/artiste/" data-reveal="up">Découvrir son parcours</a></div>
        <figure class="curatorial-studio-photo" data-reveal="image"><div><img src="/assets/patricia-lustre.webp" srcset="/assets/patricia-lustre.webp 1050w, /assets/editorial/patricia-au-travail.jpeg 1920w" sizes="(max-width: 800px) 92vw, 52vw" width="1050" height="1400" loading="lazy" decoding="async" alt="Patricia Lustre, pinceau en main, travaillant sur un grand portrait de zèbre" data-parallax="-38" data-parallax-scale="1.025"></div><figcaption>Patricia Lustre dans son atelier · Photographie</figcaption></figure>
      </div>
    </section>

    <section id="rencontrer" class="curatorial-selection wrap" aria-labelledby="selection-title">
      <div class="curatorial-selection-heading"><div><p class="eyebrow" data-reveal="up">Un accrochage choisi</p><h2 id="selection-title" data-reveal="up">Prendre le temps<br>d’une œuvre.</h2></div><p data-reveal="up">Six peintures pour entrer dans l’univers de Patricia. Des regards, des lumières, des présences qui se répondent.</p></div>
      {selected}
      <div class="curatorial-selection-footer" data-reveal="up"><p>La visite continue.<br><span>40 œuvres à découvrir.</span></p>{btn('/oeuvres/', 'Explorer toute la galerie', 'outline')}</div>
    </section>

    <section class="curatorial-universes wrap" aria-labelledby="universes-title"><p id="universes-title" class="eyebrow" data-reveal="up">Deux façons de regarder le vivant</p>
      <a class="curatorial-universe" href="/univers/regards-animaliers/" data-reveal="up"><div><h2>Regards animaliers</h2><span>28 peintures</span></div><div class="curatorial-universe-image">{image('regard-de-feu')}</div><span class="curatorial-universe-action">Découvrir</span></a>
      <a class="curatorial-universe" href="/univers/vigne-et-lumiere/" data-reveal="up"><div><h2>Vigne & lumière</h2><span>12 peintures</span></div><div class="curatorial-universe-image">{image('au-dela-du-rouge')}</div><span class="curatorial-universe-action">Découvrir</span></a>
    </section>

    <section class="curatorial-guide-invitation wrap" aria-labelledby="guide-invitation-title"><div><p class="eyebrow" data-reveal="up">Pour accompagner votre regard</p><h2 id="guide-invitation-title" data-reveal="up">Une question<br>devant la toile&nbsp;?</h2></div><div data-reveal="up"><p>La technique, un détail, une autre œuvre à découvrir. Le guide de galerie vous accompagne au fil de la visite.</p><button class="text-link" type="button" data-gallery-chat-open data-gallery-question="Comment découvrir les œuvres ?">Ouvrir le guide de visite</button><span class="curatorial-guide-caption">Des repères rédigés autour des œuvres.</span></div></section>

    <section class="section exhibitions-teaser curatorial-events"><div class="wrap"><div class="section-heading"><div><p class="eyebrow" data-reveal="up">Voir les œuvres, rencontrer l’artiste</p><h2 data-reveal="up">Les rendez-vous.</h2></div><a class="text-link" href="/expositions/" data-reveal="up">Toutes les expositions</a></div>{event_row('12–14','MARS 2027','Animal Art Bruxelles','Salon international d’art animalier · Belgique','/expositions/animal-art-bruxelles-2027/','2027-03-14')}{event_row('02–04','AVRIL 2027','Festival Inter’Nature','Coup de cœur du festival · Saint-Claude, Jura','/expositions/fina-2027/','2027-04-04')}</div></section>
    {contact_band()}
    '''
