"""Builds the Shopify theme from the static storefront in dist/ and shopify/.

Usage: python3 shopify/build-theme.py [--out DIR] [--esbuild PATH] [--zip FILE]
The output directory is rebuilt from scratch, so never hand-edit it. Liquid that must survive a
rebuild lives in shopify/ and is copied in. Nothing here talks to Shopify or needs credentials.
"""
import argparse,re,shutil,subprocess,zipfile
from pathlib import Path as P
R=P(__file__).resolve().parent.parent
ap=argparse.ArgumentParser()
ap.add_argument('--out',default=str(R/'shopify/build'))
ap.add_argument('--esbuild',default=str(R.parent/'buildtools/node_modules/.bin/esbuild'))
ap.add_argument('--zip')
a_=ap.parse_args()
d=R/'dist';t=P(a_.out);a=t/'assets'
shutil.rmtree(t,ignore_errors=True)
for n in ['assets','layout','templates','config','snippets']:(t/n).mkdir(parents=True,exist_ok=True)
imgs={str(p.relative_to(d)):p for p in d.rglob('*') if p.suffix in ['.png','.ico','.jpg','.webp','.avif']}
assert len(set(p.name for p in imgs.values()))==len(imgs)
for p in imgs.values():shutil.copy(p,a/p.name)
shutil.copy(d/'bakery.css',a/'bakery.css')
# Fonts and the select arrow are referenced by bakery.css with relative URLs, so they sit beside it.
for p in [*d.glob('*.woff2'),d/'select-arrow.svg']:shutil.copy(p,a/p.name)
def url(n):return "{{ '"+n+"' | asset_url }}"
pat=re.compile(r'(?<![\w./-])/?('+'|'.join(map(re.escape,sorted(imgs,key=len,reverse=True)))+r')(?![\w.-])')
(t/'layout/theme.liquid').write_text('''<!doctype html><html lang="en-NZ" data-theme="light"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex">
<title>Daily Bread | Auckland Bakery &amp; Deli</title>
{{ content_for_header }}
{% render 'db-shopify-data' %}
{{ 'bakery.css' | asset_url | stylesheet_tag }}
<script>window.dbAssets={'''+','.join('"'+k+'":'+url(p.name).replace('asset_url','asset_url | json') for k,p in imgs.items())+''' };</script>
{% unless template.suffix == 'holiday' %}<script>const entry=location.hash.slice(1)||'home';if(['home','shop','catering'].includes(entry))document.documentElement.classList.add(entry+'-entry')</script>{% endunless %}
</head><body>{{ content_for_layout }}</body></html>''')
for page,name,js in [('index','index','storefront'),('holiday-hours','index.holiday','holiday-hours')]:
 s=(d/(page+'.html')).read_text().split('<body>')[1].split('</body>')[0]
 # Blocks marked demo-only are the static demo's own checkout and wording. The theme replaces each
 # with shopify/views/<name>.html, or drops it when no such file exists.
 def swap(m):
  f=R/'shopify/views'/(m[1]+'.html')
  return f.read_text().rstrip('\n') if f.exists() else ''
 s,swapped=re.subn(r'<!-- demo-only:([\w-]+) -->.*?<!-- /demo-only:\1 -->',swap,s,flags=re.S)
 assert page!='index' or swapped==3,swapped
 assert 'demo-only' not in s
 s=pat.sub(lambda m:url(imgs[m[1]].name),s).replace('/holiday-hours"','/?view=holiday"').replace('/'+js+'.js',url(js+'.js'))
 (t/'templates'/(name+'.liquid')).write_text(s)
 b=subprocess.check_output([a_.esbuild,str(d/(js+'.js')),'--bundle','--format=esm']).decode()
 def sub(m):
  st=m[0]
  if st[1:-1] in imgs:
   v='window.dbAssets['+st+']'
   return '['+v+']' if b[m.end():].startswith(':') else v
  return pat.sub(lambda x:'" + window.dbAssets["'+x[1]+'"] + "',st)
 b=re.sub(r'"(?:photos/|[\w-]+\.)(?:[^"\n]*)"',sub,b).replace('"/holiday-hours"','"/?view=holiday"')
 f=a/(js+'.js');f.write_text(b);subprocess.run(['node','--check',str(f)],check=True)
import json
(t/'config/settings_schema.json').write_text(json.dumps([{"name":"theme_info","theme_name":"Daily Bread","theme_version":"0.2.0-dev","theme_author":"Daily Bread","theme_documentation_url":"https://dailybread.co.nz","theme_support_email":"hello@dailybread.co.nz"},{"name":"Commerce","settings":[{"type":"text","id":"live_product_ids","label":"Live product IDs","info":"Comma-separated catalogue IDs sold through Shopify. Every other product shows as unavailable.","default":"3"}]}],indent=1))
(t/'config/settings_data.json').write_text(json.dumps({"current":{"live_product_ids":"3"}},indent=1))
for f in (R/'shopify/snippets').glob('*.liquid'):shutil.copy(f,t/'snippets'/f.name)
(t/'templates/404.liquid').write_text('<a href="/">Return to Daily Bread</a>')
if a_.zip:
 with zipfile.ZipFile(a_.zip,'w',8) as z:
  for p in t.rglob('*'):
   if p.is_file():z.write(p,p.relative_to(t))
