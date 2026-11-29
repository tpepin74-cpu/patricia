"""Progressive mobile gallery shell. All destinations retain their own URLs."""
from html import escape
import json


def icon(name):
    paths = {
        'home': '<path d="m4 10 8-6 8 6v10H4Z"/><path d="M9 20v-7h6v7"/>',
        'gallery': '<rect x="3.5" y="3.5" width="6" height="7" rx="1"/><rect x="14.5" y="3.5" width="6" height="7" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><rect x="14.5" y="14.5" width="6" height="6" rx="1"/>',
        'heart': '<path d="M20 5.8a5 5 0 0 0-7.1 0L12 6.7l-.9-.9a5 5 0 0 0-7.1 7.1L12 21l8-8.1a5 5 0 0 0 0-7.1Z"/>',
        'guide': '<path d="M5 4.5h14A1.5 1.5 0 0 1 20.5 6v10a1.5 1.5 0 0 1-1.5 1.5h-7l-5.5 3v-3H5A1.5 1.5 0 0 1 3.5 16V6A1.5 1.5 0 0 1 5 4.5Z"/><path d="M7.5 9.5h9m-9 4h5.5"/>',
        'menu': '<path d="M4 7h16M4 12h16M4 17h16"/>',
        'close': '<path d="m6 6 12 12M18 6 6 18"/>',
        'share': '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/>',
        'universe': '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 4.5 5 12.5 0 17-5-4.5-5-12.5 0-17Z"/>',
        'artist': '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
        'phone': '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10 18h4"/>',
    }
    return f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>'


def page_kind(path):
    if path == '/': return 'home'
    if path == '/favoris/': return 'saved'
    if path.startswith('/oeuvres/') and path != '/oeuvres/': return 'artwork'
    if path == '/oeuvres/' or path.startswith('/univers/'): return 'gallery'
    if path == '/artiste/': return 'artist'
    if path.startswith('/expositions/'): return 'events'
    return 'other'


def mobile_header(path):
    back = ''
    if path != '/':
        if page_kind(path) == 'artwork':
            href, label = '/oeuvres/', 'Retour aux œuvres'
        elif path.startswith('/expositions/') and path != '/expositions/':
            href, label = '/expositions/', 'Retour aux expositions'
        elif path.startswith('/univers/') and path != '/univers/':
            href, label = '/univers/', 'Retour aux univers'
        else:
            href, label = '/', 'Retour à l’accueil'
        back = f'<a href="{href}" class="app-back app-only" aria-label="{label}">Retour</a>'
    return back, ''


def save_button(work, detail=False):
    slug, title = escape(work['slug'], quote=True), escape(work['title'], quote=True)
    cls = 'app-detail-save' if detail else 'app-save-button'
    label = '<span data-save-label>Enregistrer</span>' if detail else ''
    return f'<button type="button" class="{cls} app-only" data-save-artwork="{slug}" data-artwork-title="{title}" aria-label="Enregistrer {title} dans les favoris" aria-pressed="false">{icon("heart")}{label}</button>'


def detail_actions(work):
    title = escape(work['title'], quote=True)
    return f'<div class="app-detail-actions app-only">{save_button(work, True)}<button type="button" data-share-artwork="{escape(work["slug"], quote=True)}" data-share-title="{title}" aria-label="Partager l’œuvre {title}">{icon("share")}<span>Partager</span></button></div>'


def detail_navigation(work, works):
    index = next(i for i, item in enumerate(works) if item['slug'] == work['slug'])
    links = []
    for step, label in [(-1, 'Œuvre précédente'), (1, 'Œuvre suivante')]:
        adjacent = works[(index + step) % len(works)]
        links.append(f'<a href="/oeuvres/{adjacent["slug"]}/"><span>{label}</span><strong>{escape(adjacent["title"])}</strong></a>')
    return '<nav class="app-detail-next app-only" aria-label="Parcourir les œuvres">'+''.join(links)+'</nav>'


def mobile_home_shortcuts():
    return f'''<nav class="app-quick-access app-only wrap" aria-label="À découvrir"><a href="/oeuvres/"><span class="app-quick-icon">{icon('gallery')}</span><span>La galerie</span></a><a href="/univers/"><span class="app-quick-icon">{icon('universe')}</span><span>Les univers</span></a><a href="/artiste/"><span class="app-quick-icon">{icon('artist')}</span><span>L’artiste</span></a></nav>'''


def mobile_visit_card():
    return f'''<section class="app-visit-card app-only wrap" aria-label="Visite de la galerie"><img src="/assets/patricia-lustre.webp" width="1050" height="1400" alt="Patricia Lustre dans son atelier" loading="lazy" decoding="async"><div><p class="eyebrow">Dans l’atelier</p><h2>Une visite<br>à votre rythme.</h2><p>Le regard, la lumière, la matière. Choisissez le fil de votre visite.</p><button type="button" data-gallery-chat-open>{icon('guide')}<span>Ouvrir le guide</span></button></div></section>'''


def mobile_shell(path, works):
    kind = page_kind(path)
    active = 'home' if kind == 'home' else 'saved' if kind == 'saved' else 'gallery' if kind in {'gallery','artwork'} else 'menu'
    links = []
    for key, label, href, symbol in [('home','Accueil','/','home'),('gallery','Œuvres','/oeuvres/','gallery'),('saved','Favoris','/favoris/','heart')]:
        current = ' aria-current="page"' if key == active else ''
        badge = '<span class="app-saved-count" hidden aria-hidden="true"></span>' if key == 'saved' else ''
        links.append(f'<a href="{href}" data-app-tab="{key}"{current}><span class="app-tab-icon">{icon(symbol)}{badge}</span><span>{label}</span></a>')
    links.append(f'<button type="button" data-app-tab="guide" data-gallery-chat-open aria-controls="gallery-chat-dialog" aria-haspopup="dialog" aria-expanded="false"><span class="app-tab-icon">{icon("guide")}</span><span>Guide</span></button>')
    links.append(f'<button type="button" data-app-tab="menu" data-app-menu-open aria-controls="app-menu-sheet" aria-haspopup="dialog" aria-expanded="false"{" aria-current=page" if active=="menu" else ""}><span class="app-tab-icon">{icon("menu")}</span><span>Menu</span></button>')
    menu = [
        ('/artiste/', 'L’artiste', 'Parcours & démarche'),
        ('/atelier/', 'L’atelier', 'Du regard à la peinture'),
        ('/univers/', 'Les univers', 'Regards animaliers, vigne & lumière'),
        ('/expositions/', 'Les expositions', 'L’art se rencontre aussi en vrai'),
        ('/acquerir/', 'Acquérir une œuvre', 'Un échange direct avec Patricia'),
        ('/contact/', 'Contacter Patricia', 'Prolonger la rencontre'),
    ]
    menu_links = '<a href="/oeuvres/" class="app-resume-link" data-app-resume hidden><span>Reprendre la visite</span><small data-app-resume-title></small></a>'+''.join(f'<a href="{url}"{" aria-current=page" if path==url else ""}><span>{title}</span><small>{subtitle}</small></a>' for url,title,subtitle in menu)
    index = json.dumps([{'slug':a['slug'],'title':a['title'],'url':'/oeuvres/'+a['slug']+'/'} for a in works], ensure_ascii=False, separators=(',',':')).replace('<','\\u003c')
    return f'''<nav class="mobile-app-nav app-only" aria-label="Navigation de la galerie">{''.join(links)}</nav>
    <dialog id="app-menu-sheet" class="app-menu-sheet" aria-labelledby="app-menu-title"><div class="app-sheet-handle" aria-hidden="true"></div><header class="app-sheet-header"><div><p class="eyebrow">Patricia Lustre</p><h2 id="app-menu-title">Explorer.</h2></div><button type="button" class="app-sheet-close" data-app-menu-close aria-label="Fermer le menu">{icon('close')}</button></header><nav class="app-menu-links" aria-label="Explorer la galerie">{menu_links}</nav><button type="button" class="app-install-button" data-app-install>{icon('phone')}<span>Ajouter à l’écran d’accueil</span></button><div class="app-menu-footer"><a href="/informations/">Informations</a><a href="/confidentialite/">Confidentialité</a><button type="button" class="motion-toggle" aria-pressed="false">Réduire les animations</button></div></dialog>
    <dialog id="app-install-sheet" class="app-install-sheet" aria-labelledby="app-install-title"><div class="app-sheet-handle" aria-hidden="true"></div><header class="app-sheet-header"><div><p class="eyebrow">Votre galerie</p><h2 id="app-install-title">À portée de main.</h2></div><button type="button" class="app-sheet-close" data-app-install-close aria-label="Fermer les instructions d’installation">{icon('close')}</button></header><div class="app-install-body"><p data-app-install-status role="status"></p><button type="button" class="button dark" data-app-install-native hidden>Ajouter la galerie</button><div data-app-install-instructions><p>Retrouvez les œuvres depuis l’écran d’accueil de votre téléphone.</p><h3>Sur iPhone ou iPad</h3><p>Dans Safari, ouvrez le menu Partager, puis choisissez « Sur l’écran d’accueil » et confirmez « Ajouter ».</p><h3>Sur Android</h3><p>Dans le menu de votre navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil », si cette option est proposée.</p></div><p class="small-note">L’accès à la galerie et à ses images nécessite une connexion Internet.</p></div></dialog>
    <div id="app-toast" class="app-toast" role="status" aria-live="polite" aria-atomic="true"></div>
    <script id="app-artwork-index" type="application/json">{index}</script>'''
