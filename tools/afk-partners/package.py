"""Build both public ZIPs deterministically from an explicit list of source files."""
from argparse import ArgumentParser
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1] / 'afk-lobbies'
DEST = SITE / 'downloads'
BACKUPS = {'catalog.json': ('items', list), 'calculated-cards.json': ('cards', dict)}


def validate_data(name, content):
    data = json.loads(content)
    field, kind = BACKUPS[name]
    if data.get('version') != 1 or not isinstance(data.get(field), kind) or not data[field]:
        raise ValueError(f'Invalid AFK catalog format in {name}')


def shared_block(page, start, end):
    if page.count(start) != 1 or page.count(end) != 1 or page.index(end) < page.index(start):
        raise ValueError(f'Missing or ambiguous catalog block in {SITE / "index.html"}: {start}')
    return page.split(start, 1)[1].split(end, 1)[0].strip() + '\n'


def catalog():
    # Ship the site's picker, including its actual page-size controls, without a runtime iframe.
    page = (SITE / 'index.html').read_text(encoding='utf8')
    css = shared_block(page, '/* Begin shared AFK catalog */', '/* End shared AFK catalog */')
    dialogs = shared_block(page, '<!-- Begin shared AFK catalog -->', '<!-- End shared AFK catalog -->')
    files = {name: (SITE / name).read_text(encoding='utf8')
             for name in ('loot-catalog.js', *BACKUPS)}
    for name in BACKUPS:
        validate_data(name, files[name])
    files['catalog.css'] = (HERE / 'catalog-base.css').read_text(encoding='utf8') + '\n' + css
    files['catalog-picker.js'] = (HERE / 'catalog-picker.js').read_text(encoding='utf8')
    return dialogs, files


def package(kind, frontend, dialogs, shared, check):
    files = {'README.md': (HERE / 'README.md').read_text(encoding='utf8'),
             'public/afk-player.js': (HERE / 'afk-player.js').read_text(encoding='utf8')}
    for name in frontend:
        content = (HERE / kind / name).read_text(encoding='utf8')
        if name == 'index.html':
            if content.count('</head>') != 1 or content.count('</body>') != 1:
                raise ValueError(f'Cannot insert catalog in {kind}/index.html')
            content = content.replace('</head>', '  <link rel="stylesheet" href="./catalog.css">\n</head>')
            content = content.replace('</body>', dialogs + '</body>')
        files['public/' + name] = content
    files.update({'public/' + name: content for name, content in shared.items()})
    path = DEST / f'afk-player-{kind}.zip'
    if check:
        # A live data refresh doesn't require a ZIP rebuild. Check the offline
        # snapshots for compatibility and all other files for exact parity.
        with ZipFile(path) as archive:
            for name in BACKUPS:
                validate_data(name, archive.read('public/' + name))
            if sorted(archive.namelist()) != sorted(files) or any(
                    archive.read(name) != content.encode('utf8') for name, content in files.items()
                    if name.removeprefix('public/') not in BACKUPS):
                raise SystemExit(f'{path.name} is out of date. Run python tools/afk-partners/package.py')
        return
    with ZipFile(path, 'w') as archive:
        for name, content in files.items():
            archive.writestr(ZipInfo(name), content, compress_type=ZIP_DEFLATED)
    print(path.name, path.stat().st_size)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Check both downloads without writing them')
    args = parser.parse_args()
    if not args.check:
        DEST.mkdir(exist_ok=True)
    dialogs, shared = catalog()
    package('sdk', ['index.html', 'example.js'], dialogs, shared, args.check)
    package('controller', ['index.html', 'controller.css', 'controller.js'], dialogs, shared, args.check)
