from html.parser import HTMLParser
from urllib.request import urlopen, Request
from urllib.parse import urljoin
from pathlib import Path
import json,re,unicodedata,io,time,html
from concurrent.futures import ThreadPoolExecutor,as_completed
from PIL import Image,ImageOps,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[1]
SOURCE='https://www.i-cac.fr/artiste/lustre-patricia.html'
class Parser(HTMLParser):
 def __init__(self): super().__init__();self.works=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='a' and a.get('data-gallery')=='oeuvres':
   d=html.unescape(re.sub(r'\s+',' ',a.get('data-description',''))).strip()
   nums=re.search(r'(\d+)\s*(?:cm)?\s*[x×]\s*(\d+)\s*(?:cm)?',d)
   status=re.search(r'(vendu|disponible)',d,re.I)
   title=a['data-title']
   slug=unicodedata.normalize('NFKD',title.replace('œ','oe')).encode('ascii','ignore').decode().lower()
   slug=re.sub('[^a-z0-9]+','-',slug).strip('-')
   self.works.append(dict(slug=slug,title=title,technique=d[:nums.start()].strip() if nums else d,dimensions=(f'{nums[1]} × {nums[2]} cm' if nums else ''),sourceUrl=urljoin(SOURCE,a['href']),sourcePage=SOURCE,image=f'/assets/artworks/{slug}.webp',thumbnail=f'/assets/artworks/{slug}-small.webp',sourceStatus=status[0].lower() if status else None,category='pending',sourceDescription=d))
(ROOT/'research').mkdir(exist_ok=True)
(ROOT/'dist/assets/artworks').mkdir(parents=True,exist_ok=True)
snapshot=ROOT/'research/icac.html'
if not snapshot.exists(): snapshot.write_bytes(urlopen(Request(SOURCE,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read())
p=Parser();p.feed(snapshot.read_text())
assert len(p.works)==40,len(p.works)
def fetch(w):
 for attempt in range(3):
  try:
   req=Request(w['sourceUrl'],headers={'User-Agent':'Mozilla/5.0'})
   data=urlopen(req,timeout=45).read()
   im=ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGB')
   w['originalWidth'],w['originalHeight']=im.size
   im.thumbnail((1600,1600),Image.Resampling.LANCZOS)
   w['width'],w['height']=im.size
   im.save(ROOT/'dist'/w['image'].lstrip('/'),'WEBP',quality=90,method=6)
   sm=im.copy();sm.thumbnail((700,700),Image.Resampling.LANCZOS)
   sm.save(ROOT/'dist'/w['thumbnail'].lstrip('/'),'WEBP',quality=86,method=6)
   return w
  except Exception as e:
   if attempt==2: raise
   time.sleep(.5)
with ThreadPoolExecutor(max_workers=6) as ex:
 futures={ex.submit(fetch,w):w for w in p.works}
 for f in as_completed(futures):
  try: print('OK',f.result()['title'],flush=True)
  except Exception as e: print('ERROR',futures[f]['title'],e,flush=True)

CLASSIFICATION = {'palette-naturelle': {'category': 'vigne', 'alt': 'Palette naturelle : grappe de raisins multicolores, peinture à l’huile de Patricia Lustre'}, 'au-dela-du-rouge': {'category': 'vigne', 'alt': 'Au delà du rouge : grappe de raisins rouges, peinture à l’huile de Patricia Lustre'}, 'equinoxe': {'category': 'vigne', 'alt': 'Equinoxe : grains de raisin clairs, noirs et rouges, peinture à l’huile de Patricia Lustre'}, 'veraison': {'category': 'vigne', 'alt': 'Véraison : grains de raisin blanc, peinture à l’huile de Patricia Lustre'}, 'coeur-de-vendange': {'category': 'vigne', 'alt': 'Cœur de vendange : tableau de raisins dans une ouverture en pierre, peinture à l’huile de Patricia Lustre'}, 'vendange-en-lumiere': {'category': 'vigne', 'alt': 'Vendange en lumière : raisins jaunes et feuille de vigne, peinture à l’huile de Patricia Lustre'}, 'lascension-silencieuse': {'category': 'animal', 'alt': 'L’ascension silencieuse : oiseau en vol dans une forêt, peinture à l’huile de Patricia Lustre'}, 'loeil-du-predateur': {'category': 'animal', 'alt': 'L’œil du prédateur : portrait de félin, peinture à l’huile de Patricia Lustre'}, 'lappel-du-majestueux': {'category': 'animal', 'alt': 'L’appel du majestueux : cerf au brame, peinture à l’huile de Patricia Lustre'}, 'loeil-du-silence': {'category': 'animal', 'alt': 'L’œil du silence : regard d’éléphant en gros plan, peinture à l’huile de Patricia Lustre'}, 'force-silencieuse': {'category': 'animal', 'alt': 'Force silencieuse : portrait de loup, peinture à l’huile de Patricia Lustre'}, 'loeil-de-la-terre': {'category': 'animal', 'alt': 'L’œil de la terre : regard d’éléphant, peinture à l’huile de Patricia Lustre'}, 'reflets-dhorizon': {'category': 'animal', 'alt': 'Reflets d’horizon : regard de zèbre, peinture à l’huile de Patricia Lustre'}, 'entre-force-et-douceur': {'category': 'animal', 'alt': 'Entre force et douceur : œil de cheval, peinture à l’huile de Patricia Lustre'}, 'discretion': {'category': 'animal', 'alt': 'Discrétion : bécasse dans les herbes, peinture à l’huile de Patricia Lustre'}, 'loeil-de-linstinct': {'category': 'animal', 'alt': 'L’œil de l’instinct : portrait de félin de face, peinture à l’huile de Patricia Lustre'}, 'petit-prince': {'category': 'animal', 'alt': 'Petit prince : portrait de chevreuil, peinture à l’huile de Patricia Lustre'}, 'regard-daltitude': {'category': 'animal', 'alt': 'Regard d’altitude : regard de girafe, peinture à l’huile de Patricia Lustre'}, 'loeil-de-lynx': {'category': 'animal', 'alt': 'L’œil de lynx : portrait de lynx, peinture à l’huile de Patricia Lustre'}, 'chrome': {'category': 'vigne', 'alt': 'Chrome : raisins gris et grain doré, peinture à l’huile de Patricia Lustre'}, 'lapparition': {'category': 'animal', 'alt': 'L’apparition : chevreuil peint sur toile, peinture à l’huile de Patricia Lustre'}, 'vigilance': {'category': 'animal', 'alt': 'Vigilance : portrait de zèbre, peinture à l’huile de Patricia Lustre'}, 'anatomie-du-vol-de-la-palombe': {'category': 'animal', 'alt': 'Anatomie du vol de la Palombe : étude de palombe en vol, peinture à l’huile de Patricia Lustre'}, 'patience': {'category': 'animal', 'alt': 'Patience : félin au repos, peinture à l’huile de Patricia Lustre'}, 'ancrage': {'category': 'animal', 'alt': 'Ancrage : portrait de buffle, peinture à l’huile de Patricia Lustre'}, 'impulsion': {'category': 'animal', 'alt': 'Impulsion : portrait de guépard, peinture à l’huile de Patricia Lustre'}, 'anatomie-du-vol': {'category': 'animal', 'alt': 'Anatomie du vol : étude de bécasse en vol, peinture à l’huile de Patricia Lustre'}, 'loeil-sauvage': {'category': 'animal', 'alt': 'L’œil sauvage : portrait de félin, peinture à l’huile de Patricia Lustre'}, 'fierte': {'category': 'animal', 'alt': 'Fierté : portrait de coq, peinture à l’huile de Patricia Lustre'}, 'regard-de-feu': {'category': 'animal', 'alt': 'Regard de feu : œil de tigre, peinture à l’huile de Patricia Lustre'}, 'vision-nocturne': {'category': 'animal', 'alt': 'Vision nocturne : œil de rapace nocturne, peinture à l’huile de Patricia Lustre'}, 'predation': {'category': 'animal', 'alt': 'Prédation : regard de lion, peinture à l’huile de Patricia Lustre'}, 'predateur': {'category': 'animal', 'alt': 'Prédateur : portrait de félin, peinture à l’huile de Patricia Lustre'}, 'le-temoin-invisible': {'category': 'animal', 'alt': 'Le témoin invisible : portrait de lynx, peinture à l’huile de Patricia Lustre'}, 'columbus-palumbus': {'category': 'animal', 'alt': 'Columbus Palumbus : portrait de pigeon ramier, peinture à l’huile de Patricia Lustre'}, 'lumiere-de-vigne': {'category': 'vigne', 'alt': 'Lumière de vigne : raisins jaunes en format vertical, peinture à l’huile de Patricia Lustre'}, 'lelue': {'category': 'vigne', 'alt': 'L’Elue : raisins clairs, noirs et rouges, peinture à l’huile de Patricia Lustre'}, 'les-courbes-du-vivant': {'category': 'vigne', 'alt': 'Les courbes du vivant : raisins blancs en gros plan, peinture à l’huile de Patricia Lustre'}, 'abondance': {'category': 'vigne', 'alt': 'Abondance : raisins rouges en gros plan, peinture à l’huile de Patricia Lustre'}, 'les-joyaux-du-cep': {'category': 'vigne', 'alt': 'Les joyaux du cep : grappe de raisins rouges et noirs, peinture à l’huile de Patricia Lustre'}}
for w in p.works:
 w.update(CLASSIFICATION[w['slug']])

(ROOT/'research/artworks.json').write_text(json.dumps(p.works,ensure_ascii=False,indent=2))
W,H=1500,2200
sheet=Image.new('RGB',(W,H),'#f5f3ee');dr=ImageDraw.Draw(sheet)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
for i,w in enumerate(p.works):
 x=(i%5)*300;y=(i//5)*275
 path=ROOT/'dist'/w['thumbnail'].lstrip('/')
 if path.exists():
  im=Image.open(path);im.thumbnail((278,236))
  sheet.paste(im,(x+11+(278-im.width)//2,y+8+(236-im.height)//2))
 dr.text((x+9,y+249),f"{i+1}. {w['title'][:31]}",fill='#222222',font=font)
sheet.save(ROOT/'research/artwork-contact-sheet.jpg',quality=94)
print('CONTACT SHEET READY',flush=True)
