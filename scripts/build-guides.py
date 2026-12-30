"""Generate public guide pages from MSBT community_library/build-guides.json.

Use only editorial fields. No folder hashes, private submission IDs or serials
belong on these pages. The library independently shows only approved gear.
"""
import argparse
from html import escape as e
import json
from pathlib import Path
import re
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://www.funkyoushift.com'
BASE = '/community/builds/'
HOME = ORIGIN + BASE
HUNTERS = ('Amon', 'C4SH', 'Harlowe', 'Loveless', 'Rafa', 'Vex')


def page(path, title, description, body, metadata):
    url = HOME + path
    data = json.dumps({'@context': 'https://schema.org', 'url': url, **metadata},
                      ensure_ascii=False, indent=2).replace('<', r'\u003c')
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(description)}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{ORIGIN}/images/tile-character-builds-v17.webp">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/community/library.css">
<link rel="stylesheet" href="{BASE}guides.css">\n<link rel="stylesheet" href="{BASE}gear.css">
<script type="application/ld+json">{data}</script>
<script defer src="/privacy-choices.js?v=20261230a"></script></head>
<body>
<header><a href="/">FunkYouSHiFT</a><nav aria-label="Main"><a href="/borderlands-builds.html">Build planner</a> · <a href="/community/">Community Library</a></nav></header>
<main>
{body}
</main>
</body>
</html>
"""


def controls(records, *, directory=False):
    fields = [
        ('hunter', 'Vault Hunter', {b['hunter'] for b in records}),
        ('author', 'Creator', {name for b in records for name in b['authors']}),
        ('type', 'Build type', {b['type'] for b in records}),
        ('coverage', 'Gear coverage', {b.get('coverage', 'Guide only') for b in records}),
    ]
    result = []
    for key, title, options in fields:
        choices = ''.join(f'<option>{e(item)}</option>' for item in sorted(options, key=str.casefold))
        result.append(f'<label>{title}<select name="{key}"><option value="">All</option>{choices}</select></label>')
    if directory:
        return ('<div class="gear-filters filter-main"><label>Build source<select name="source"><option value="">All sources</option><option value="save">Save loadout</option><option value="gear">Gear folder only</option><option value="guide">Guide only</option></select></label>'
                + result[0] + '<button type="reset">Reset</button></div>'
                + '<details id="guide-more"><summary>More filters</summary><div class="gear-filters">'
                + ''.join(result[1:]) + '</div></details>')
    return '<div class="gear-filters">' + ''.join(result) + '<button type="reset">Reset</button></div>'


def coverage(b):
    label = b.get('coverage', 'Guide only')
    kind = label.split()[0].lower()
    badge = f'<span class="gear-badge {kind}">{e(label)}</span> <span class="gear-type">{e(b["type"])}</span>'
    if 'gear' not in b:
        return badge
    g = b['gear']
    fields = [('shield', 'shield'), ('ordnance', 'ordnance'), ('repkit', 'repkit'),
              ('classMod', 'class mod'), ('enhancement', 'enhancement')]
    included = [f'{g["weapons"]}/4 weapon slots'] + [s for k,s in fields if g[k]]
    missing = [s for k,s in fields if not g[k]]
    unused = g.get('unusedWeapons', 0)
    if unused:
        if unused + g['weapons'] != 4 or missing or label != 'As equipped':
            raise ValueError('Incorrect source slots for '+b['slug'])
        included.append(f'{unused} weapon slot' + ('s' if unused > 1 else '') + ' unused in the source')
    if label == 'One-gun build':
        if g['weapons'] != 1 or missing or unused:
            raise ValueError('Incorrect one-gun coverage for '+b['slug'])
        included[0] = '1 required weapon (3 slots optional)'
    elif g['weapons'] + unused < 4:
        count = 4-g['weapons']-unused
        missing.insert(0, f'{count} weapon slot' + ('s' if count > 1 else ''))
    lines = f'<p class="gear-slots"><b>Included</b> · {", ".join(included)}'
    if missing:
        lines += f'<br><b>Missing</b> · {", ".join(missing)}'
    return badge + lines + '</p>'


SKILLS = json.loads((ROOT/'scripts/guide-skills.json').read_text(encoding='utf8'))


def profile_id(name):
    return re.sub('[^a-z0-9]+', '-', name.lower()).strip('-')


def byline(b):
    return ', '.join(f'<a href="{BASE}creators/{profile_id(a)}/">{e(a)}</a>' for a in b['authors'])



SAVED = json.loads((ROOT/'scripts/save-loadouts.json').read_text(encoding='utf8'))


def saved_section(info):
    """Show source ranks separately from planner ranks and their maximums."""
    parts = []
    totals = [0, 0]
    for graph in info['graphs']:
        tree = graph['tree']
        spec = 'Specializations' in tree
        label = re.sub('^progress_(?:graph_)?[^_]+_', '', tree, flags=re.I)
        label = label.replace('ProgressGraph_', '').replace('_', ' ')
        rows = []
        branch = 0
        for node in graph['entries']:
            points = node.get('rank', 0)
            if type(points) is not int or points < 0 or not node['name'].strip() or not (points or node.get('active')):
                raise ValueError('Missing skill or invalid saved rank')
            branch += points
            value = str(points) if points else 'Active'
            rows.append(f'<li>{e(node["name"])} <b>{value}</b></li>')
        totals[spec] += branch
        suffix = f' · {branch}' if branch else ''
        parts.append(f'<h3>{e(label)}{suffix}</h3><ul>{"".join(rows)}</ul>')
    if totals != [69, info['specialization']] or info['points'] != 69:
        raise ValueError('Inconsistent source ranks')
    return ('<details class="ranks"><summary>69 skill points · View saved ranks</summary>'
            f'<p>Specialization is separate with {totals[1]} points spent. Some names are save identifiers. '
            'Sending gear leaves your skills unchanged.</p>' + ''.join(parts) + '</details>')


def source_link(info):
    url = info['source']
    if re.fullmatch(r'https://drive\.google\.com/file/d/[\w-]+/view', url):
        label = 'Original save on Google Drive'
    elif re.fullmatch(r'https://discord\.com/channels/\d+/\d+/\d+', url):
        label = 'Save post on Discord'
    else:
        raise ValueError('Unrecognized source link')
    return f'<a href="{e(url)}">{label}</a>'

def skill_section(b):
    info = SKILLS.get(b['slug'], {})
    groups = info.get('branches', {})
    ranks = [r for branch in groups.values() for r in branch]
    if groups and (sum(n for _, n, _ in ranks) != 69
                   or any(not name.strip() or not 0 < n <= cap for name, n, cap in ranks)):
        raise ValueError('Invalid skill ranks for '+b['slug'])
    links = []
    text = ''
    for url in b['guides']:
        if b.get('relatedGuide'):
            continue
        if 'mobalytics.gg' in url:
            links.append(f'<a href="{e(url)}">Open the creator’s skill tree</a>')
        elif info.get('seconds') and not any('Watch' in x for x in links):
            sec = info['seconds']
            video = url.split('&')[0] + f'&t={sec}s'
            links.append(f'<a href="{e(video)}">Watch the skill walkthrough at {sec//60}:{sec%60:02}</a>')
    if b['slug'] in SAVED:
        text = saved_section(SAVED[b['slug']])
    elif ranks:
        parts = []
        for tree, entries in groups.items():
            total = sum(n for _, n, _ in entries)
            rows = ''.join(f'<li>{e(name)} <b>{n}/{cap}</b></li>' for name, n, cap in entries)
            parts.append(f'<h3>{e(tree)} · {total}</h3><ul>{rows}</ul>')
        text = ('<details class="ranks"><summary>69 skill points · View by tree</summary>'
                '<p>Default setup in the linked guide. Follow the creator’s instructions for augments and alternate setups.</p>'
                + ''.join(parts) + '</details>')
    if not links and b['slug'] not in SAVED:
        links.append(f'<a href="{e(b["guides"][0])}">See the original build video for skills</a>')
    return '<h2>Skills</h2>' + text + ('<p>' + ' · '.join(links) + '</p>' if links else '')


def profiles(records):
    files, directory = {}, []
    for name in sorted({a for b in records for a in b['authors']}, key=str.casefold):
        path = 'creators/' + profile_id(name) + '/'
        if not profile_id(name) or path+'index.html' in files:
            raise ValueError(name)
        group = [b for b in records if name in b['authors']]
        count = len(group)
        directory.append(f'<li><a href="{BASE}{path}">{e(name)}</a> · {count}</li>')
        cards = []
        for b in group:
            urls = dict.fromkeys(u.split('&')[0] for u in b['guides'])
            sources = ' · '.join(f'<a href="{e(url)}">{"Discord save" if "discord.com" in url else ("Related " if b.get("relatedGuide") else "") + ("Video" if "youtube.com" in url else "Written guide")}</a>' for url in urls)
            cards.append(f"""<article class="collection"><h2><a href="{BASE}{b['slug']}/">{e(b['name'])}</a></h2>
<p>{e(b['hunter'])} · {e(b['type'])}</p><p>Build by {byline(b)}</p>
<p>{e(b['summary'])}</p><p>{sources}</p></article>""")
        title = f'{name} | Borderlands 4 level 70 builds'
        desc = 'Explore level 70 builds by '+name+' for '+', '.join(sorted({b['hunter'] for b in group}))+'. Find original guides, collaborators and gear.'
        body = f"""<nav><a href="{BASE}">Level 70 builds</a> / <a href="{BASE}creators/">Creators</a></nav>
<p class="eyebrow">BORDERLANDS 4 · BUILD CREATOR</p><h1>{e(name)}</h1>
<p class="intro">{e(desc)}</p><div class="collections">{"".join(cards)}</div>"""
        files[path+'index.html'] = page(path,title,desc,body,{
            '@type':'CollectionPage','name':title, 'about':{'@type':'Person','name':name},
            'hasPart':[{'@type':'WebPage','name':b['name'],'url':HOME+b['slug']+'/'} for b in group]})
    title = 'Borderlands 4 build creators'
    body = f'<a href="{BASE}">Level 70 builds</a><h1>{title}</h1><ul class="creator-list">{"".join(directory)}</ul>'
    files['creators/index.html'] = page('creators/',title,'Browse original build guides by creator and collaborator.',body,
                                        {'@type':'CollectionPage','name':title})
    return files


def detail(b, related):
    name, hunter = b['name'], b['hunter']
    authors = ', '.join(b['authors'])
    title = f'{name} | Level 70 {hunter} build by {authors} | Borderlands 4'
    if name.endswith(hunter):
        title = f'{name} | Level 70 build by {authors} | Borderlands 4'
    links = []
    for guide in b['guides']:
        if guide == SAVED.get(b['slug'], {}).get('source'):
            continue
        if re.fullmatch(r'https://www\.youtube\.com/watch\?v=[\w-]{11}(&t=\d+s)?', guide):
            label = 'Watch on YouTube'
            if '&t=' in guide:
                minutes, seconds = divmod(int(guide.split('&t=')[1][:-1]), 60)
                label += f' at {minutes}:{seconds:02d}'
        elif re.fullmatch(r'https://mobalytics\.gg/borderlands-4/(profile/[\w-]+/)?builds/[\w-]+', guide):
            label = 'Read the Mobalytics guide'
        else:
            raise ValueError(guide)
        if b.get('relatedGuide'):
            label = 'Related video' if 'youtube.com' in guide else 'Related written guide'
        links.append(f'<a href="{e(guide)}">{label}</a>')
    if b['slug'] in SAVED:
        links.append(source_link(SAVED[b['slug']]))
    credit = f'<p>{e(b["credit"])}</p>' if b.get('credit') else ''
    others = ' · '.join(f'<a href="{BASE}{r["slug"]}/">{e(r["name"])}</a>' for r in related if r != b)
    gear = (f'<div hidden id="approved-folder" data-hunter="{hunter}" data-build="{b["slug"]}"></div>\n<script defer src="{BASE}approved.js"></script>'
            if b.get('addedBy') else '<p><strong>Guide only.</strong> This entry has no verified level 70 gear folder.</p>')
    body = f"""<nav><a href="{BASE}">Level 70 builds</a> / <a href="{BASE}#{hunter}">{hunter}</a></nav>
<article>
<p class="eyebrow">BORDERLANDS 4 · LEVEL 70 · {hunter.upper()}</p>
<h1>{e(name)}</h1>
<p class="byline">Build by <strong>{byline(b)}</strong></p>
{credit}
<p class="intro">{e(b['summary'])}</p>
<div class="sources">{' '.join(links)}</div>
<h2>Gear and setup</h2>
<p>{e(b['tip'])}</p>
{skill_section(b)}
<h2>Library gear</h2>
{coverage(b)}
<p>Coverage counts four weapon slots and five support slots. Alternatives can share a slot.</p>
{gear}
</article>
<section><h2>More {hunter} builds</h2><p>{others}</p>
<a href="/community/?q={quote(hunter)}">Browse approved {hunter} gear in the Community Library</a></section>"""
    metadata = {
        '@type': 'WebPage', 'name': title, 'description': b['summary'],
        'isPartOf': {'@type': 'CollectionPage', 'url': HOME},
        'mainEntity': {'@type': 'CreativeWork', 'name': name, 'description': b['summary'],
                       'about': {'@type': 'VideoGame', 'name': 'Borderlands 4'},
                       'creator': [{'@type': 'Person', 'name': a, 'url':HOME+'creators/'+profile_id(a)+'/'} for a in b['authors']],
                       'citation': b['guides']}
    }
    return page(b['slug']+'/', title, b['summary'], body, metadata)


def render(records):
    files, sections, items = {}, [], []
    for b in records:
        if (not re.fullmatch('[a-z0-9]+(-[a-z0-9]+)*', b['slug']) or b['hunter'] not in HUNTERS
                or not b['guides'] or not b['authors'] or not all(x.strip() for x in b['authors'])):
            raise ValueError(b['slug'])
    for hunter in HUNTERS:
        group = sorted((b for b in records if b['hunter'] == hunter), key=lambda b: b['name'])
        cards = []
        for b in group:
            path = b['slug'] + '/index.html'
            if path in files:
                raise ValueError(path)
            files[path] = detail(b, group)
            authors = byline(b)
            label = coverage(b)
            if b['slug'] in SAVED:
                source, source_label = 'save', 'Save loadout'
            elif b.get('addedBy'):
                source, source_label = 'gear', 'Gear folder only'
            else:
                source, source_label = 'guide', ''
            if source_label:
                label = f'<span class="gear-badge">{source_label}</span> {label}'
            attrs = ' '.join(f'data-{key}="{e(value)}"' for key,value in [
                ('hunter', hunter), ('author', json.dumps(b['authors'])), ('type', b['type']),
                ('coverage', b.get('coverage', 'Guide only')), ('source', source)])
            cards.append(f"""<article class="collection" {attrs}><h3><a href="{BASE}{b['slug']}/">{e(b['name'])}</a></h3>
<strong>Build by {authors}</strong><p>{e(b['summary'])}</p>{label}</article>""")
            items.append({'@type': 'ListItem', 'position': len(items)+1,
                          'url': HOME+b['slug']+'/', 'name': b['name']})
        sections.append(f'<section id="{hunter}"><h2>{hunter}</h2><div class="collections">{"".join(cards)}</div></section>')
    jump = ' '.join(f'<a href="#{h}">{h}</a>' for h in HUNTERS)
    title = 'Borderlands 4 Builds by Vault Hunter | Level 70 Gear & Skills'
    desc = 'Filter level 70 BL4 builds by Vault Hunter, creator or gear coverage. Compare save loadouts, item codes and guides with links to the original creators.'
    body = f"""<p class="eyebrow">COMMUNITY BUILDS · SAVES &amp; GUIDES</p>
<h1>Borderlands 4 level 70 builds</h1>
<p class="intro">Choose <a href="?source=save">Save loadouts</a> for gear, skill ranks and the creator’s save. Gear folders let you copy item codes. Guide-only builds link to the original creator without a gear folder.</p>
<p><a href="/afk-lobbies/">BL4 AFK lobbies</a> · <a href="creators/">Creators</a> · <a href="/community/submit.html?build=1">Submit a build</a></p>
<nav class="sources" aria-label="Vault Hunters">{jump}</nav>
<form hidden id="guide-filters">
{controls(records, directory=True)}</form>
<p id="guide-count" role="status"></p>
<details class="guide-key"><summary>What do the gear labels mean?</summary><p class="gear-key">Complete builds cover four weapon slots and five support slots. One-gun builds include the single weapon required by the creator and all five support slots. As equipped covers every filled slot when the creator leaves a slot empty. Source gear keeps the lower levels shown in the guide. Gear collections contain multiple variants. Guide-only entries link to the creator without an item folder.</p></details>
<script defer src="{BASE}filters.js?v=20261226"></script>
{chr(10).join(sections)}"""
    files['index.html'] = page('', title, desc, body, {
        '@type': 'CollectionPage', 'name': title, 'description': desc,
        'mainEntity': {'@type': 'ItemList', 'itemListElement': items}})
    files.update(profiles(records))
    return files


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('catalog', type=Path)
    cli.add_argument('--check', action='store_true')
    args = cli.parse_args()
    records = list(json.loads(args.catalog.read_text(encoding='utf8')).values())
    records.extend(json.loads((ROOT / 'scripts/guide-only.json').read_text(encoding='utf8')))
    files = render(records)
    outputs = {ROOT / 'community/builds' / p: data for p, data in files.items()}
    sitemap = ROOT / 'sitemap.xml'
    xml = ''.join(line for line in sitemap.read_text(encoding='utf8').splitlines(True)
                  if '<loc>'+HOME not in line)
    urls = ''.join(f'  <url><loc>{HOME}{p[:-10]}</loc></url>\n' for p in sorted(files))
    outputs[sitemap] = xml.replace('</urlset>', urls+'</urlset>')
    main_page = ROOT / 'community/index.html'
    start, end = '<!-- build filters -->', '<!-- end filters -->'
    original = main_page.read_text(encoding='utf8')
    before, after = original.split(start)
    outputs[main_page] = before + start + controls([b for b in records if b.get('addedBy')]) + end + after.split(end)[1]
    guides = [b for b in records if not b.get('addedBy')]
    guide_rows = ''.join(
        f'<li data-hunter="{b["hunter"]}" data-type="{e(b["type"])}" data-author="{e(json.dumps(b["authors"]))}">'
        f'<a href="{BASE}{b["slug"]}/">{e(b["name"])}</a> · {byline(b)} · {e(b["type"])}</li>'
        for b in guides)
    a, z = '<!-- source guides -->', '<!-- end source guides -->'
    before, after = outputs[main_page].split(a)
    outputs[main_page] = before+a+guide_rows+z+after.split(z)[1]
    for path, data in outputs.items():
        if args.check:
            if not path.exists() or path.read_text(encoding='utf8') != data:
                raise SystemExit(f'Stale guide output in {path}')
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(data, encoding='utf8', newline='\n')
    print(f'{len(records)} guides, index and sitemap verified' if args.check else f'Generated {len(files)} pages')


if __name__ == '__main__':
    main()
