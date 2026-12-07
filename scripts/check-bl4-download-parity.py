"""Check the BL4 links and version labels on both public download entry points."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import sys
from urllib.request import Request, urlopen
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://www.funkyoushift.com'
CDN = 'https://downloads.funkyoushift.com'
TOOLS = 'borderlands-resources.html'
DOWNLOADS = 'downloads/index.html'
VERSION = r'[0-9]+\.[0-9]+\.[0-9]+'
ROWS = {
    'Windows installer': ('win', 'MSBT-Installer-v{}.exe'),
    'Windows portable ZIP': ('zip', 'MSBT-Portable-v{}-win-x64.zip'),
    'Linux AppImage': ('linux', 'MSBT-Installer-v{}-linux-x64.AppImage'),
    'Linux portable archive': ('tar', 'MSBT-Portable-v{}-linux-x64.tar.gz'),
    'Android controller APK': ('apk', 'MSBT-Mobile-Controller.apk'),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def release_rows(html):
    section, = re.findall(r'<section\b[^>]*\bid="bl4"[^>]*>(.*?)</section>', html, re.S)
    unified = re.search(fr'<h3>({VERSION}) stable</h3>', section)
    separate = re.search(fr'<h3>Windows ({VERSION}) · Linux ({VERSION})</h3>', section)
    require(bool(unified) != bool(separate), 'Expected one desktop release heading')
    windows, linux = separate.groups() if separate else (unified[1], unified[1])
    rows = {}
    for fragment in re.findall(r'<li\b[^>]*>.*?</li>', section, re.S):
        row = ElementTree.fromstring(fragment)
        label = row.findtext('a')
        if label not in ROWS:
            continue
        key, template = ROWS[label]
        version = row.findtext('small') or ''
        url = row.find('a').attrib['href']
        require(key not in rows, f'Duplicate Downloads row: {label}')
        require(re.fullmatch(VERSION, version), f'Invalid Downloads version for {label}')
        if key == 'apk':
            require(re.fullmatch(re.escape(CDN) + '/msbt-v' + VERSION + '/' + re.escape(template), url),
                    f'Unexpected Android download URL: {url}')
        else:
            desktop = windows if key in ('win', 'zip') else linux
            expected = f'{CDN}/msbt-v{desktop}/' + template.format(desktop)
            require(version == desktop and url == expected, f'Downloads row differs from {desktop}: {label}')
        rows[key] = (url, version)
    require(len(rows) == len(ROWS), 'Downloads must contain all four desktop packages and the Android APK')
    return rows


def render_tools(html, rows):
    counts = Counter()

    def button(m):
        key = m['key']
        counts[key] += 1
        return m['prefix'] + rows[key][0] + '"'

    html = re.sub(r'(?P<prefix><a\s+data-bl4-download="(?P<key>[^"]+)"[^>]*?\shref=")[^"]+"', button, html)
    require(counts == {'win': 2, 'zip': 1, 'linux': 1, 'tar': 1, 'apk': 1},
            f'Missing or duplicate BL4 Tools buttons: {dict(counts)}')
    split = rows['win'][1] != rows['linux'][1]
    labels = [('windows', 'win'), ('linux', 'linux')] if split else [('desktop', 'win')]
    for platform, key in [*labels, ('android', 'apk')]:
        html, n = re.subn(fr'(<span data-bl4-version="{platform}">)[^<]*(</span>)',
                          lambda m: m[1] + 'v' + rows[key][1] + m[2], html)
        require(n == 1, f'Missing or duplicate {platform} Tools version')

    def metadata(m):
        data = json.loads(m[2])
        graph = {node.get('@id'): node for node in data['@graph']}
        original = json.dumps(data)
        for fragment, key in [('msbt', 'win'), ('msbt-mobile', 'apk')]:
            app = graph[f'{SITE}/{TOOLS}#{fragment}']
            require(app['@type'] == 'SoftwareApplication', f'Invalid {fragment} metadata')
            app['downloadUrl'], app['softwareVersion'] = rows[key]
        if split:
            windows = graph[f'{SITE}/{TOOLS}#msbt']
            windows['operatingSystem'] = 'Windows'
            linux = dict(windows, **{'@id': f'{SITE}/{TOOLS}#msbt-linux', 'operatingSystem': 'Linux',
                         'softwareVersion': rows['linux'][1], 'downloadUrl': rows['linux'][0]})
            prior = graph.get(linux['@id'])
            if prior is None:
                data['@graph'].insert(data['@graph'].index(windows) + 1, linux)
            else:
                prior.update(linux)
        entries = graph[f'{SITE}/{TOOLS}#tools']['itemListElement']
        android, = [entry for entry in entries if entry.get('name') == 'Borderlands 4 Modding Tools Mobile Controller APK']
        android['url'] = rows['apk'][0]
        if original == json.dumps(data):
            return m[0]
        return m[1] + json.dumps(data, ensure_ascii=False, indent=2) + m[3]

    html, n = re.subn(r'(<script type="application/ld\+json">)(.*?)(</script>)', metadata, html, flags=re.S)
    require(n == 1, 'Expected the Tools structured-data graph')
    targets = {url for url, _ in rows.values()}
    for url in re.findall(re.escape(CDN) + r'/msbt-v[^"\s<>]+', html):
        require(url in targets, f'Untracked or stale Tools link: {url}')
    return html


def fetch(url, method='GET'):
    request = Request(url, method=method, headers={'User-Agent': 'MSBT release parity check', 'Cache-Control': 'no-cache'})
    return urlopen(request, timeout=25)


def get(url):
    with fetch(url) as r:
        return r.read().decode('utf-8')


def manual_windows(source, rows):
    if rows['win'][1] == rows['linux'][1]:
        return {}
    pins = json.loads((ROOT / 'scripts/bl4-manual-windows.json').read_text(encoding='utf-8'))
    require(pins['version'] == rows['win'][1] and pins['scope'] == 'windows', 'Manual Windows pin mismatch')
    names = [rows[key][0].rsplit('/', 1)[1] for key in ('win', 'zip')]
    require(set(pins['assets']) == set(names), 'Expected two pinned Windows artifacts')
    for row in pins['assets'].values():
        require(type(row['size']) is int and row['size'] > 0 and re.fullmatch('[0-9a-f]{64}', row['sha256']), 'Invalid pinned Windows artifact')
    for version, filename in [(rows['win'][1], 'bl4-windows-SHA256SUMS.txt'), (rows['linux'][1], 'bl4-SHA256SUMS.txt')]:
        require(source.count(f'href="{CDN}/msbt-v{version}/{filename}"') == 1, 'Missing platform checksum link')
    return pins


def check_live_feeds(rows, pins):
    feed = get(f'{CDN}/updates/bl4/latest.json')
    desktop = json.loads(feed)
    android = json.loads(get(f'{CDN}/updates/bl4/mobile-version.json'))
    require(desktop['version'] == rows['linux'][1], 'Shared updater and Linux version differ')
    if pins:
        digest = hashlib.sha256(feed.encode()).hexdigest()
        require(digest == pins['shared_feed_sha256'], 'Shared desktop updater changed')
        url = f"{CDN}/msbt-v{pins['version']}/bl4-windows-SHA256SUMS.txt"
        checksum = get(url)
        require(hashlib.sha256(checksum.encode()).hexdigest() == pins['checksum_sha256'], 'Windows checksum changed')
        published = dict((name, sha) for sha, name in (line.split() for line in checksum.splitlines()))
        require(len(checksum.splitlines()) == 2 and published == {n:r['sha256'] for n,r in pins['assets'].items()}, 'Windows checksum entries disagree')
    require((android['apkUrl'], android['versionName']) == rows['apk'], 'Android feed and Downloads differ')
    assets = {a['name']: a for a in desktop['assets']}
    require(len(assets) == len(desktop['assets']) == 4, 'Expected four distinct desktop feed assets')
    for key, (url, _) in rows.items():
        name = url.rsplit('/', 1)[1]
        if pins and key in ('win', 'zip'):
            asset = pins['assets'][name]
        else:
            asset = android if key == 'apk' else assets[name]
        with fetch(url, 'HEAD') as response:
            require(response.status == 200 and int(response.headers['Content-Length']) == asset['size'] > 0,
                    f'Download size disagrees with the feed: {url}')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument('--sync', action='store_true', help='Update Tools from the local Downloads page')
    mode.add_argument('--live', action='store_true', help='Check the public pages, release feeds and package URLs')
    args = cli.parse_args()
    source = get(SITE + '/downloads/') if args.live else (ROOT / DOWNLOADS).read_text(encoding='utf-8')
    rows = release_rows(source)
    pins = manual_windows(source, rows)
    path = ROOT / TOOLS
    tools = get(f'{SITE}/{TOOLS}') if args.live else path.read_text(encoding='utf-8')
    expected = render_tools(tools, rows)
    if args.sync and expected != tools:
        path.write_text(expected, encoding='utf-8', newline='\n')
    else:
        require(tools == expected, 'Stale Tools links, versions or structured data. Run this script with --sync.')
    if args.live:
        check_live_feeds(rows, pins)
    print(f'BL4 Windows {rows["win"][1]}, Linux {rows["linux"][1]} and Android {rows["apk"][1]} agree across download entry points.')


if __name__ == '__main__':
    try:
        main()
    except (KeyError, ValueError, OSError, ElementTree.ParseError) as exc:
        sys.exit(f'BL4 release check failed: {exc}')
