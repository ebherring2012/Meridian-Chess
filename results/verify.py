#!/usr/bin/env python3
"""Recount Meridian 1.0's two release matches. Python 3.9+, GPL-3.0-or-later."""
import argparse
from collections import Counter
import csv
import hashlib
import io
import json
from pathlib import Path
import random
import re
from statistics import quantiles
import zipfile

HERE = Path(__file__).resolve().parent
PREFIX = 'Meridian-vs-Stockfish-19-'
MAC = PREFIX + 'Mac.zip'
WEB = PREFIX + 'Browser.pgn'
SHA = {
    MAC: 'd80fe765a6e3290d64f27c79de43306db7e84d41e503c0c4352b9e9650f3bfbe',
    WEB: '5052e91373170a25b3e4fd35510026c1e83b25dc2c81d94ee732b9709e9e8c85',
    'final.json': '876d6e9fac6de84721e4eb26f03382455099f3989e00f644082b2a02bc1a23ac',
}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def verified(path, digest=None):
    data = path.read_bytes()
    check(hashlib.sha256(data).hexdigest() == (digest or SHA[path.name]),
          f'Unexpected SHA-256 for {path}')
    return data


def replay(pgn, ply_count):
    import chess.pgn

    game = chess.pgn.read_game(io.StringIO(pgn))
    check(game and not game.errors, 'Could not replay game')
    check(sum(1 for _ in game.mainline_moves()) == ply_count, 'Ply count mismatch')


def count(pgn, fens, browser, replay_moves):
    """Group by opening and candidate color. Count in half-points."""
    opponent = 'Stockfish 19' if browser else 'SF19'
    label = 'Browser' if browser else 'Mac'
    scores = {}
    plies = 0
    limits = 0
    check(len(fens) == len(set(fens)), 'Repeated opening')
    for game in re.split(r'(?=^\[Event )', pgn, flags=re.M):
        if not game.strip():
            continue
        h = dict(re.findall(r'^\[(\w+) "(.*)"\]$', game, flags=re.M))
        check({h['White'], h['Black']} == {'Meridian', opponent}, 'Wrong engine')
        white = h['White'] == 'Meridian'
        number = int(h['Round'])
        if browser:
            check(h['RequestedMoveTime'] == '125 ms', 'Unexpected browser clock')
            check(white == bool(number % 2), 'Browser colors out of order')
            number = (number + 1) // 2
            limits += h['Conclusion'] == 'limit'
        else:
            check(h['TimeControl'] == '10+0.1', 'Unexpected native clock')
        check(1 <= number <= len(fens), 'Unexpected round')
        check(h['FEN'] == fens[number - 1], f'{label} pair {number} has wrong FEN')
        check((number, white) not in scores, 'Duplicate game')
        check(game.split()[-1] == h['Result'], 'PGN result marker disagrees')
        score = {'1-0': 2, '1/2-1/2': 1, '0-1': 0}[h['Result']]
        scores[number, white] = score if white else 2 - score
        plies += int(h['PlyCount'])
        if replay_moves:
            replay(game, int(h['PlyCount']))
    check(len(scores) == len(fens) * 2, 'Missing games')
    wdl = tuple(Counter(scores.values())[n] for n in (2, 1, 0))
    points = sum(scores.values()) / 2
    print(f'{label}: {len(fens)} pairs, W/D/L {wdl}, {points:g}/{len(scores)} '
          f'({points / len(scores):.2%}), {plies:,} plies')
    if browser:
        check((wdl, plies, limits) == ((49, 121, 30), 26661, 34), 'Browser mismatch')
    else:
        check((wdl, plies) == ((516, 1092, 272), 229426), 'Mac mismatch')
    return scores


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('downloads', type=Path, help='Folder with the two original match files')
    ap.add_argument('--replay', action='store_true', help='Validate moves with chess 1.11.2')
    options = ap.parse_args()
    manifest = json.loads(verified(HERE / 'final.json'))
    fens = verified(HERE / 'final.epd', manifest['book_sha256']).decode().splitlines()
    check(len(fens) == manifest['pairs'] == 940, 'Native schedule mismatch')
    browser = json.loads((HERE / 'browser-plan.json').read_text())['pairs']
    check(len(browser) == 100, 'Browser schedule mismatch')
    count(verified(options.downloads / WEB).decode(), [p['fen'] for p in browser],
          True, options.replay)
    with zipfile.ZipFile(io.BytesIO(verified(options.downloads / MAC))) as archive:
        moves = archive.read('Meridian-match/Meridian-vs-Stockfish-19.pgn').decode()
    scores = count(moves, fens, False, options.replay)
    pairs = []
    with (HERE / 'pairs.csv').open(newline='') as file:
        for n, row in enumerate(csv.DictReader(file), 1):
            check(int(row['opening']) == n and row['fen'] == fens[n - 1], 'Bad CSV opening')
            for white, side in ((True, 'white'), (False, 'black')):
                check(float(row['points_as_' + side]) * 2 == scores[n, white], 'Bad CSV score')
            pairs.append(scores[n, True] + scores[n, False])
            check(float(row['pair_points']) * 2 == pairs[-1], 'Bad CSV total')
    check(len(pairs) == len(fens), 'Bad CSV length')
    stats = manifest['statistics']
    rng = random.Random(stats['seed'])
    samples = [sum(rng.choices(pairs, k=len(pairs))) for _ in range(stats['resamples'])]
    cuts = quantiles(samples, n=40, method='inclusive')
    low, high = (q / (4 * len(pairs)) for q in (cuts[0], cuts[-1]))
    print(f'Native paired bootstrap 95% interval: {low:.2%} to {high:.2%}')
    target = json.loads((HERE / 'summary.json').read_text())['pair_bootstrap_95']
    check(max(abs(low - target[0]), abs(high - target[1])) < 1e-12, 'Interval mismatch')
    print('All checks passed.')


if __name__ == '__main__':
    main()
