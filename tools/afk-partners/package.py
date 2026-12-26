"""Build both public ZIPs deterministically from an explicit list of source files."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1] / 'afk-lobbies' / 'downloads'


def package(kind, frontend):
    files = {name: name for name in ('README.md', 'server.mjs', 'keygen.mjs')}
    files['public/afk-player.js'] = 'afk-player.js'
    files.update({'public/' + name: kind + '/' + name for name in frontend})
    path = DEST / f'afk-player-{kind}.zip'
    with ZipFile(path, 'w') as archive:
        for name, source in files.items():
            content = (HERE / source).read_text(encoding='utf8')
            archive.writestr(ZipInfo(name), content, compress_type=ZIP_DEFLATED)
        archive.writestr(ZipInfo('.gitignore'), '.env\n.env.*\n')
    print(path.name, path.stat().st_size)


if __name__ == '__main__':
    DEST.mkdir(exist_ok=True)
    package('sdk', ['index.html', 'example.js'])
    package('controller', ['index.html', 'controller.css', 'controller.js'])
