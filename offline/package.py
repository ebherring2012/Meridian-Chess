#!/usr/bin/env python3
"""Build Meridian Offline from local inputs. Python 3.9+, GPL-3.0-or-later."""
from base64 import b64encode
from pathlib import Path
from hashlib import sha256
import argparse
import json
import shutil
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
NET = '68c2eb0df1cdb6bf15a51d3515c914965d0f4428402c6ff76e4914843eb629c8'
RULES = 'ccf63ba6a6023ccebc8c110361361b8e14f85d40b556eff387baa8ede4fdd21f'


def require_hash(file, expected):
    if sha256(file.read_bytes()).hexdigest() != expected:
        raise ValueError(f'Unexpected SHA-256 for {file}')


def build(web, network, rules, target):
    require_hash(network, NET)
    require_hash(rules, RULES)
    assets = target / 'assets'
    assets.mkdir(parents=True, exist_ok=False)
    shutil.copyfile(HERE / 'Meridian.html', target / 'Meridian.html')
    for name in ['board.css', 'board.js', 'club.svg', 'chess-LICENSE.txt']:
        shutil.copyfile(HERE / name, assets / name)
    # chess.js 1.4.0, BSD-2-Clause. Expose only Chess in the local page.
    js = rules.read_text().split('//# sourceMappingURL=')[0]
    (assets / 'chess.js').write_text(
        '(function(exports){\n' + js + '\nwindow.Chess = exports.Chess\n})({})\n')
    source = web / 'worker.js'
    worker = source.read_text()
    glue = (web / 'meridian.js').read_text()
    wasm = b64encode((web / 'meridian.wasm').read_bytes()).decode()
    loader = "importScripts('meridian.js')"
    fetch = "  const wasm = await fetch('meridian.wasm')\n  if (!wasm.ok) throw Error('Missing code')"
    option = "wasmBinary: await wasm.arrayBuffer(),"
    if any(worker.count(text) != 1 for text in (loader, fetch, option)):
        raise ValueError('Unexpected worker version')
    # Keep the compiled module identical. Blob workers can start on file://
    # without fetching any URLs or enabling cross-origin requests.
    compiled = "  const module = new WebAssembly.Module(Uint8Array.from(atob('" + wasm + "'), c=>c.charCodeAt(0)))"
    inject = "instantiateWasm(imports, accept) { accept(new WebAssembly.Instance(module, imports), module) },"
    worker = worker.replace(fetch, compiled).replace(option, inject).replace(loader, glue)
    chunks = 0
    with network.open('rb') as model:
        while True:
            data = model.read(6 * 1024 * 1024)
            if not data:
                break
            (assets / f'net-{chunks}.js').write_bytes(
                b'window.meridianChunk("' + b64encode(data) + b'")\n')
            chunks += 1
    (assets / 'engine.js').write_text(
        'window.meridianWorker=' + json.dumps(worker) +
        ';\nwindow.meridianChunks=' + str(chunks) + ';\n')
    # Explicit source list prevents local build files from entering the ZIP.
    files = (HERE / 'source-files.txt').read_text().splitlines()
    for name in files:
        src = ROOT / name
        if src.resolve() != src or not src.is_file() or ROOT not in src.parents:
            raise ValueError(f'Unexpected file in release list: {name}')
        out = target / 'source' / name
        out.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(src, out)
    shutil.copyfile(rules, target / 'source' / 'chess.js')
    shutil.copyfile(HERE / 'START.txt', target / 'START.txt')
    manifest = ''.join(sha256(p.read_bytes()).hexdigest() + '  ' +
                       p.relative_to(target).as_posix() + '\n'
                       for p in sorted(target.rglob('*')) if p.is_file())
    (target / 'SHA256SUMS').write_text(manifest)


def archive(target):
    output = target.parent / (target.name + '.zip')
    with zipfile.ZipFile(output, mode='x') as out:
        for file in sorted(target.rglob('*')):
            if file.is_file():
                info = zipfile.ZipInfo(file.relative_to(target.parent).as_posix(),
                                       (2027, 1, 1, 0, 0, 0))
                info.external_attr = 0o100644 << 16
                out.writestr(info, file.read_bytes(), zipfile.ZIP_DEFLATED, compresslevel=6)
    print(output)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('web', type=Path, help='Web folder produced by bash build.sh web')
    ap.add_argument('network', type=Path, help='Path to nn-68c2eb0df1cd.nnue')
    ap.add_argument('rules', type=Path, help='chess.js 1.4.0 dist/cjs/chess.js')
    ap.add_argument('destination', type=Path, help='Parent folder for the new kit')
    ap.add_argument('--zip', action='store_true', help='Also create a release archive')
    args = ap.parse_args()
    target = args.destination / 'Meridian-1.0-Offline'
    if target.exists():
        ap.error('Output exists. Please use a fresh destination.')
    build(args.web, args.network, args.rules, target)
    print(target / 'Meridian.html')
    if args.zip:
        archive(target)


if __name__ == '__main__':
    main()
