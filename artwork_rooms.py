"""Authored, image-led viewing rooms. Observations stay separate from catalogue facts."""
from html import escape
from pathlib import Path
from urllib.parse import quote, urlparse
import json

ROOT = Path(__file__).parent
STORIES = {p.stem: json.loads(p.read_text()) for p in (ROOT/'content/artwork-stories').glob('*.json')}
LABELS = {'animal': 'Regards animaliers', 'vigne': 'Vigne & lumière'}


def e(value):
    return escape(str(value), quote=True)


def story_paragraphs(slug):
    """Short reading for the local guide; the full room has the complete essay."""
    story = STORIES.get(slug)
    return [story['deck'], *story['reading']] if story else []


def _paragraphs(items):
    return ''.join(f'<p>{e(text)}</p>' for text in items)


def _image(work, source, cls='', eager=False):
    url, width, height = source
    return f'<img class="{cls}" data-artwork-image="{e(work["slug"])}" src="{e(url)}" width="{width}" height="{height}" alt="{e(work["alt"])}" loading="{"eager" if eager else "lazy"}" decoding="async" {"fetchpriority=high" if eager else ""}>'


def _detail(work, source, detail, index):
    slug, title = work['slug'], work['title']
    x, y = detail['focus']
    zoom = detail['zoom']
    image = _image(work, source, 'room-focus-image')
    return f'''<section class="room-detail-section" id="{'details' if index == 0 else 'detail-matiere'}" aria-labelledby="room-detail-title-{index}">
      <div class="room-focus" data-artwork-focus data-focus-x="{x}" data-focus-y="{y}" data-focus-zoom="{zoom}" data-focus-direction="{'in' if index == 0 else 'out'}" style="--focus-x:{x}%;--focus-y:{y}%;--focus-zoom:{zoom}">
        <figure class="room-focus-stage">
          <a class="room-focus-window" href="{e(source[0])}" data-gallery-viewer-open data-gallery-artwork="{e(slug)}" data-viewer-detail="{index}" aria-label="Agrandir : {e(detail['title'])}, détail de {e(title)}">{image}</a>
          <figcaption class="room-focus-label"><span>Détail de l’œuvre</span><span>{e(detail['title'])}</span></figcaption>
        </figure>
      </div>
      <div class="room-focus-copy wrap"><h2 id="room-detail-title-{index}" data-reveal="up">{e(detail['title'])}</h2><div data-reveal="up" data-delay=".1"><p>{e(detail['text'])}</p><a class="text-link" href="{e(source[0])}" data-gallery-viewer-open data-gallery-artwork="{e(slug)}" data-viewer-detail="{index}">Explorer ce détail</a></div></div>
    </section>'''


def room_body(work, works, source, cards, btn, save, facts):
    story = STORIES[work['slug']]
    slug, title, category = work['slug'], work['title'], work['category']
    collection = 'regards-animaliers' if category == 'animal' else 'vigne-et-lumiere'
    known = {item['slug']: item for item in works}
    index = next(i for i, item in enumerate(works) if item['slug'] == slug)
    previous, following = works[(index-1) % len(works)], works[(index+1) % len(works)]
    related = [s for s in story['related'] if s in known and s != slug]
    related += [item['slug'] for item in works if item['category'] == category and item['slug'] != slug and item['slug'] not in related]
    related = list(dict.fromkeys(related))[:3]
    statement = ' '.join(f'<span class="room-statement-word">{e(word)}</span>' for word in story['statement'].split())
    process = ''.join(f'''<article class="room-process-step" data-reveal="up"><p class="eyebrow">{e(step['label'])}</p><h3>{e(step['title'])}</h3><p>{e(step['text'])}</p></article>''' for step in story['process'])
    palette = ''.join(f'''<div><span class="room-palette-color" style="--palette-color:{e(swatch['hex'])}" aria-hidden="true"></span><span>{e(swatch['name'])}</span></div>''' for swatch in story['palette'])
    source_labels = {'www.i-cac.fr': 'Le catalogue i-CAC', 'www.fina-hautjura.fr': 'La démarche présentée au FINA', 'hebdo39.net': 'L’entretien avec Patricia dans Hebdo39'}
    sources = ''.join(f'<a href="{e(url)}" target="_blank" rel="noopener noreferrer">{e(source_labels.get(urlparse(url).netloc, "La source de référence"))}<span class="sr-only"> (nouvel onglet)</span></a>' for url in dict.fromkeys(story['source_urls']))
    photographic = slug in {'coeur-de-vendange', 'lumiere-de-vigne', 'lapparition', 'anatomie-du-vol'}
    reproduction = 'Photographie de présentation de l’œuvre' if photographic else 'Reproduction de l’œuvre entière'
    long_title = ' room-title-long' if len(title) > 24 else ''
    detail1, detail2 = story['details']
    x, y = detail2['focus']
    method_image = _image(work, source, 'room-material-image')
    return f'''
    <article class="work-room" data-work-room="{e(slug)}" data-exhibition-work="{e(slug)}">
      <nav class="room-breadcrumb wrap" aria-label="Fil d’Ariane"><a href="/oeuvres/">Les œuvres</a><span aria-hidden="true">/</span><a href="/univers/{collection}/">{LABELS[category]}</a></nav>
      <section class="room-hero" aria-labelledby="room-title" data-motion-scene>
        <div class="room-hero-heading wrap"><p class="eyebrow" data-reveal="up">{e(story['kicker'])}</p><h1 id="room-title" class="room-title{long_title}" data-reveal="up">{e(title)}</h1><p class="room-hero-byline" data-reveal="up" data-delay=".08">Patricia Lustre · {e(work['technique'])} · {e(work['dimensions'])}</p></div>
        <figure class="room-hero-figure"><div class="room-hero-art" data-parallax="-36"><a href="{e(source[0])}" data-gallery-viewer-open data-gallery-artwork="{e(slug)}" aria-label="Voir {e(title)} en plein écran">{_image(work, source, 'room-hero-image', True)}</a></div><figcaption class="room-hero-caption wrap"><span>{reproduction} · © Patricia Lustre</span><a class="text-link" href="{e(source[0])}" data-gallery-viewer-open data-gallery-artwork="{e(slug)}">Voir en plein écran</a></figcaption></figure>
        <nav class="room-chapters wrap" aria-label="Explorer cette œuvre"><a href="#lecture">Le regard</a><a href="#details">Les détails</a><a href="#geste">Le geste</a><a href="#cartel">Le cartel</a></nav>
      </section>

      <section class="room-introduction wrap" id="lecture" aria-labelledby="room-reading-title"><div class="room-reading-heading" data-reveal="up"><p class="eyebrow">Un regard de galerie</p><h2 id="room-reading-title">{e(story['reading_title'])}</h2></div><div class="room-reading-copy"><p class="room-deck" data-reveal="up">{e(story['deck'])}</p><div class="room-essay" data-reveal="up" data-delay=".12">{_paragraphs(story['reading'])}</div></div></section>

      <section class="room-statement wrap" data-artwork-statement aria-label="Une autre manière de regarder"><p>{statement}</p></section>

      {_detail(work, source, detail1, 0)}

      <section class="room-process wrap" id="geste" aria-labelledby="room-process-title"><header class="room-process-header"><p class="eyebrow" data-reveal="up">Du regard à la matière</p><h2 id="room-process-title" data-reveal="up">{e(story['process_title'])}</h2><p class="room-method-note" data-reveal="up">La pratique de Patricia, mise en regard de cette œuvre.</p></header><div class="room-process-layout"><figure class="room-material" data-motion-scene><div class="room-material-window" style="--focus-x:{x}%;--focus-y:{y}%"><div data-parallax="-48">{method_image}</div></div><figcaption>La matière représentée · Détail de {e(title)}</figcaption></figure><div class="room-process-steps">{process}</div></div><div class="room-palette" aria-label="Nuances observées dans l’œuvre" data-reveal="up"><div class="room-palette-heading"><h3>Trois nuances dans la lumière.</h3><p>Couleurs observées dans la reproduction.</p></div><div class="room-palette-swatches">{palette}</div></div></section>

      {_detail(work, source, detail2, 1)}

      <section class="room-context wrap" id="contexte" aria-labelledby="room-context-title"><div data-reveal="up"><p class="eyebrow">Dans l’univers de Patricia</p><h2 id="room-context-title">{e(story['context_title'])}</h2></div><div class="room-context-copy" data-reveal="up" data-delay=".1">{_paragraphs(story['context'])}<a class="text-link" href="/atelier/">Prolonger la visite dans l’atelier</a></div></section>

      <section class="room-cartel wrap" id="cartel" aria-labelledby="room-cartel-title"><figure class="room-return" data-reveal="image"><a href="{e(source[0])}" data-gallery-viewer-open data-gallery-artwork="{e(slug)}" aria-label="Retrouver {e(title)} dans son ensemble">{_image(work, source, 'room-return-image')}</a><figcaption>Revenir à l’ensemble · {e(title)}</figcaption></figure><div class="room-cartel-copy" data-reveal="up"><p class="eyebrow">Le cartel</p><h2 id="room-cartel-title">{e(title)}</h2>{facts(work)}<div class="exhibition-collection-actions">{save(work)}<button type="button" data-share-artwork="{e(slug)}" data-share-title="{e(title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-4 4 4-4 4 4M5 12v8h14v-8"/></svg><span>Partager</span></button></div><div class="room-contact"><p>Cette œuvre vous accompagne déjà ?</p>{btn('/contact/?oeuvre='+quote(title), 'Échanger avec Patricia')}<span>Disponibilité et prix auprès de l’artiste.</span></div><button type="button" class="text-link exhibition-guide" data-gallery-chat-open data-gallery-artwork="{e(slug)}" data-gallery-question="Approfondir cette œuvre">Poursuivre avec le guide de galerie</button></div></section>

      <details class="room-sources wrap"><summary>Sources et regard de galerie</summary><div><p>Les textes proposent une lecture des compositions et des détails visibles. Les dimensions et les supports reprennent le catalogue de l’artiste. La démarche de création est éclairée par ses présentations et ses entretiens.</p><nav aria-label="Références de cette œuvre">{sources}</nav></div></details>

      <section class="room-related wrap"><div class="section-heading"><div><p class="eyebrow">La visite continue</p><h2>D’un tableau à l’autre.</h2></div><a class="text-link" href="/oeuvres/">Toutes les œuvres</a></div>{cards(related, 'art-grid room-related-grid')}</section>
      <nav class="exhibition-sequence wrap" aria-label="Poursuivre la visite"><a href="/oeuvres/{previous['slug']}/"><span>Œuvre précédente</span><strong>{e(previous['title'])}</strong></a><a href="/oeuvres/{following['slug']}/"><span>Œuvre suivante</span><strong>{e(following['title'])}</strong></a></nav>
    </article>'''
