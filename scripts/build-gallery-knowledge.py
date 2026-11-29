"""Build a local, deterministic gallery-guide corpus from the published site.

No model, embeddings service, network access or visitor data is used here.
Editorial interpretations are authored separately from catalogue facts.
"""
from html.parser import HTMLParser
from pathlib import Path
from datetime import date
import json
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
sys.path.insert(0, str(ROOT))
from exhibition import work_reading
from artwork_rooms import STORIES, story_paragraphs
VOID = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
BLOCKS = {'h1','h2','h3','p','li','dt','dd','summary','figcaption'}
SKIP_CLASSES = {'gallery-contact','art-grid','breadcrumbs','contact-band'}


def clean(value):
    return re.sub(r'\s+', ' ', value).strip().replace(' (nouvel onglet)','')


class PageText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.blocks = []
        self.current = None
        self.title = ''
        self.h1 = ''

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        parent = self.stack[-1] if self.stack else {'main':False,'skip':False}
        state = {
            'tag':tag,
            'main':tag == 'main' or parent['main'],
            'skip':parent['skip'] or tag in {'script','style','dialog','form','nav'}
                or bool(set(attrs.get('class','').split()) & SKIP_CLASSES),
        }
        if tag not in VOID:
            self.stack.append(state)
        if tag == 'br' and self.current:
            self.current['parts'].append(' ')
        if state['main'] and not state['skip'] and tag in BLOCKS:
            self.flush()
            self.current = {'tag':tag,'parts':[]}

    def handle_data(self, text):
        if not self.stack:
            return
        state = self.stack[-1]
        if state['main'] and not state['skip'] and self.current:
            self.current['parts'].append(text)

    def handle_endtag(self, tag):
        if self.current and self.current['tag'] == tag:
            self.flush()
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i]['tag'] == tag:
                del self.stack[i:]
                break

    def flush(self):
        if not self.current:
            return
        value = clean(''.join(self.current['parts']))
        if value:
            self.blocks.append({'tag':self.current['tag'],'text':value})
            if self.current['tag'] == 'h1':
                self.h1 = value
        self.current = None


def page_record(page):
    path = page['path']
    file = DIST / path.strip('/') / 'index.html' if path != '/' else DIST / 'index.html'
    parser = PageText()
    html = file.read_text()
    parser.feed(html)
    parser.flush()
    sections = []
    heading = parser.h1 or page['title']
    paragraphs = []
    for block in parser.blocks:
        if block['tag'] in {'h1','h2','h3'}:
            if paragraphs:
                sections.append({'heading':heading,'paragraphs':paragraphs})
                paragraphs = []
            heading = block['text']
        elif block['tag'] in {'p','li','summary','figcaption'} and len(block['text']) >= 35:
            if block['text'] not in paragraphs:
                paragraphs.append(block['text'])
    if paragraphs:
        sections.append({'heading':heading,'paragraphs':paragraphs})
    record = {'url':path,'title':page['title'],'heading':parser.h1,'sections':sections,
              'text':'\n'.join(block['text'] for block in parser.blocks)}
    schema_match = re.search(r'<script type="application/ld\+json">(.*?)</script>',html,re.S)
    if schema_match:
        schema = json.loads(schema_match.group(1))
        if schema.get('@type') == 'ExhibitionEvent':
            record['event'] = {'name':schema['name'],'start':schema['startDate'],
                              'end':schema['endDate'],'place':schema['location']['name'],
                              'url':path,'practical':next((s['paragraphs'][:1] for s in sections if s['heading']=='Préparer votre visite'),[])}
    return record


pages = [page_record(p) for p in json.loads((ROOT/'research/pages.json').read_text()) if p['path'] != '/404/']
catalogue = json.loads((ROOT/'research/artworks.json').read_text())
works = []
for artwork in catalogue:
    # Source availability is archival, never a promise of present availability.
    record = {key:artwork[key] for key in ['slug','title','category','technique','dimensions','image','thumbnail','alt','width','height']}
    record['url'] = '/oeuvres/'+record['slug']+'/'
    works.append(record)
editorial_file = ROOT/'chat/editorial-guide.json'
if not editorial_file.exists():
    raise SystemExit('Missing authored chat/editorial-guide.json')
editorial = json.loads(editorial_file.read_text())
slugs = {w['slug'] for w in works}
urls = {p['url'] for p in pages}
# The forty authored rooms are the source of the guide's contextual answers.
# Build fails if a catalogue entry is missing its complete story.
assert slugs == set(STORIES), ('Artwork-room coverage mismatch', sorted(slugs ^ set(STORIES)))
existing_readings = {reading['slug']: reading for reading in editorial['artworkReadings']}
editorial['artworkReadings'] = []
for artwork in catalogue:
    previous = existing_readings.get(artwork['slug'], {})
    story = STORIES.get(artwork['slug'])
    paragraphs = story_paragraphs(artwork['slug']) or [work_reading(artwork)]
    editorial['artworkReadings'].append({
        'slug': artwork['slug'],
        'paragraphs': paragraphs,
        'keywords': previous.get('keywords', []),
        'suggestions': ['Explorer ses détails', 'Le geste de cette œuvre'],
        'details': story['details'] if story else [],
        'process': story['process'] if story else [],
        'context': story['context'] if story else [],
    })
for topic in editorial['topics']:
    for slug in topic.get('works',[]):
        assert slug in slugs, ('Unknown topic artwork',slug)
    for source in topic.get('sources',[]):
        assert source['url'].split('?')[0].split('#')[0] in urls, ('Unknown topic source',source)
for reading in editorial['artworkReadings']:
    assert reading['slug'] in slugs, ('Unknown reading',reading['slug'])
for journey in editorial['journeys']:
    for step in journey['steps']:
        assert step['slug'] in slugs, ('Unknown journey artwork',step['slug'])
corpus = {
    'schemaVersion':1,'updatedAt':date.today().isoformat(),
    'artist':'Patricia Lustre','pageCount':len(pages),'workCount':len(works),
    'works':works,'pages':pages,'events':[p['event'] for p in pages if 'event' in p],**editorial,
    'contact':{'email':'patricialustre39@gmail.com','phone':'06 68 83 17 17',
               'address':'41, rue de l’Hôpital, 39600 Arbois','url':'/contact/'},
}
target = DIST/'assets/gallery-knowledge.json'
target.write_text(json.dumps(corpus,ensure_ascii=False,separators=(',',':'))+'\n')
print(f'Gallery guide: {len(pages)} pages, {len(works)} works, {len(editorial["topics"])} topics, {len(editorial["artworkReadings"])} artwork readings; {target.stat().st_size:,} bytes.')
