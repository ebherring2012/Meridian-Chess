#!/usr/bin/env python3
"""Restore the CC0 network from the local Meridian Offline package, GPL-3.0-or-later."""
import argparse
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryFile

EXPECTED = '68c2eb0df1cdb6bf15a51d3515c914965d0f4428402c6ff76e4914843eb629c8'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets', type=Path, help='Extracted offline assets folder')
    parser.add_argument('output', type=Path, nargs='?', default=Path('nn-68c2eb0df1cd.nnue'))
    args = parser.parse_args()
    digest = sha256()
    with TemporaryFile() as tmp:
        for i in range(22):
            prefix, suffix = b'window.meridianChunk("', b'")\n'
            data = (args.assets / f'net-{i}.js').read_bytes()
            if not data.startswith(prefix) or not data.endswith(suffix):
                raise ValueError(f'Invalid network block {i}')
            decoded = b64decode(data[len(prefix):-len(suffix)], validate=True)
            digest.update(decoded)
            tmp.write(decoded)
        if digest.hexdigest() != EXPECTED:
            raise ValueError('Network checksum mismatch')
        tmp.seek(0)
        with args.output.open('xb') as out:
            while block := tmp.read(1024 * 1024):
                out.write(block)
    print(EXPECTED, args.output)


if __name__ == '__main__':
    main()
