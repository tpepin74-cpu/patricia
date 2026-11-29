"""Artwork rooms: complete reproductions, authored readings and a local viewer.

Catalogue characteristics are taken verbatim from research/artworks.json.
The readings invite observation; they are not quotations or statements of the
artist's intentions. No year, sale status, price or certificate is inferred.
"""
from html import escape
from pathlib import Path
from urllib.parse import quote
import json

from mobile_app import icon
from artwork_rooms import STORIES, room_body

ROOT = Path(__file__).parent
HD = {
    'loeil-du-silence': ('/assets/editorial/loeil-du-silence-hd.jpeg', 1920, 1391),
    'petit-prince': ('/assets/editorial/petit-prince-hd.jpeg', 1540, 1920),
    'regard-daltitude': ('/assets/editorial/regard-daltitude-hd.jpeg', 1530, 1920),
}

# Coordinates refer to the complete reproduction, including presentation margins.
# All narrative text lives in the forty authored JSON files.
NOTES = {slug: story['deck'] for slug, story in STORIES.items()}
FOCUS = {slug: tuple(tuple(detail['focus']) for detail in story['details']) for slug, story in STORIES.items()}


def e(value):
    return escape(str(value), quote=True)


def work_reading(work):
    return NOTES.get(work['slug'], 'Regardez l’œuvre dans son ensemble, puis approchez-vous d’un détail. Les changements d’échelle offrent une autre lecture de la peinture.')


def _save(work, cls='exhibition-save'):
    return f'''<button type="button" class="{cls}" data-save-artwork="{e(work['slug'])}" data-artwork-title="{e(work['title'])}" aria-pressed="false" aria-label="Enregistrer {e(work['title'])} dans les favoris">{icon('heart')}<span data-save-label>Enregistrer</span></button>'''


def _facts(work, prefix=''):
    return f'''<dl class="exhibition-facts"><div><dt>Artiste</dt><dd {prefix+'artist' if prefix else ''}>Patricia Lustre</dd></div><div><dt>Technique</dt><dd {prefix+'technique' if prefix else ''}>{e(work['technique'])}</dd></div><div><dt>Dimensions</dt><dd {prefix+'dimensions' if prefix else ''}>{e(work['dimensions'])}</dd></div></dl>'''


def _viewer(work, works):
    catalog = []
    for item in works:
        record = {key: item[key] for key in ['slug', 'title', 'technique', 'dimensions', 'image', 'width', 'height', 'alt', 'category']}
        record['reading'] = work_reading(item)
        record['url'] = '/oeuvres/' + item['slug'] + '/'
        record['focus'] = FOCUS.get(item['slug'], ((44, 40), (67, 63)))
        if item['slug'] in HD:
            record['image'], record['width'], record['height'] = HD[item['slug']]
        catalog.append(record)
    data = json.dumps(catalog, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return f'''
    <dialog id="gallery-viewer" class="gallery-viewer" aria-labelledby="gallery-viewer-title" aria-describedby="gallery-viewer-help">
      <header class="viewer-header"><span class="viewer-signature">Patricia Lustre<span>La galerie</span></span><div class="viewer-header-actions"><button type="button" data-viewer-zoom aria-pressed="false">Voir de près</button><button type="button" data-viewer-close aria-label="Fermer la vue immersive">Fermer {icon('close')}</button></div></header>
      <div class="viewer-stage" data-viewer-stage tabindex="0" aria-label="Œuvre agrandie. Utilisez les boutons pour parcourir la galerie."><div class="viewer-canvas" data-viewer-canvas><img data-viewer-picture alt="{e(work['alt'])}" width="{work['width']}" height="{work['height']}" decoding="async" draggable="false"></div><p class="viewer-load-message" data-viewer-load role="status" hidden></p></div>
      <footer class="viewer-footer"><div class="viewer-caption"><h2 id="gallery-viewer-title">{e(work['title'])}</h2><p data-viewer-subtitle>{e(work['technique'])} · {e(work['dimensions'])}</p></div><div class="viewer-bottom-actions"><button type="button" data-viewer-notice aria-expanded="false" aria-controls="gallery-viewer-notice">À propos de l’œuvre</button><nav aria-label="Parcourir les œuvres" class="viewer-controls"><button type="button" data-viewer-prev aria-label="Voir l’œuvre précédente">Précédente</button><span data-viewer-position aria-live="polite" aria-atomic="true"></span><button type="button" data-viewer-next aria-label="Voir l’œuvre suivante">Suivante</button></nav></div><p id="gallery-viewer-help" class="viewer-help">Faites glisser pour parcourir les œuvres. Le bouton « Voir de près » permet d’agrandir l’image.</p></footer>
      <section id="gallery-viewer-notice" class="viewer-notice" aria-labelledby="viewer-notice-title" hidden>
        <header><p class="eyebrow">À propos de l’œuvre</p><button type="button" data-viewer-notice-close aria-label="Fermer la notice">{icon('close')}</button></header>
        <h3 id="viewer-notice-title">{e(work['title'])}</h3>
        {_facts(work, 'data-viewer-')}
        <p class="viewer-reading" data-viewer-reading>{e(work_reading(work))}</p>
        <div class="viewer-collection-actions">{_save(work, 'viewer-save')}<button type="button" data-share-artwork="{e(work['slug'])}" data-share-title="{e(work['title'])}">{icon('share')}<span>Partager</span></button></div>
        <a class="button dark" data-viewer-contact href="/contact/?oeuvre={quote(work['title'])}">Échanger sur cette œuvre</a>
        <div class="viewer-notice-links"><button type="button" class="text-link" data-viewer-guide>Explorer avec le guide</button><a class="text-link" data-viewer-page href="/oeuvres/{e(work['slug'])}/">Ouvrir la fiche</a></div>
        <p class="viewer-availability">Disponibilité et prix à confirmer auprès de Patricia.</p>
      </section>
    </dialog>
    <script id="gallery-viewer-catalog" type="application/json">{data}</script>'''


def detail_body(work, works, artwork_image, cards, btn):
    """The complete viewing room and its accessible fullscreen viewer."""
    source = HD.get(work['slug'], (work['image'], work['width'], work['height']))
    return room_body(work, works, source, cards, btn, _save, _facts) + _viewer(work, works)
