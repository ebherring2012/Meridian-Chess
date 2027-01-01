# Browser builds

[Play the hosted edition](https://blunderclub.devs.li/meridian) · [Download the offline board](https://github.com/ebherring2012/Meridian-Chess/releases/download/v1.0.0/Meridian-1.0-Offline.zip)

## Compile the engine

Activate [Emscripten 7.0.5](https://github.com/emscripten-core/emsdk/tree/7.0.5) and run the following from the root of a clean checkout.

```sh
bash build.sh web
```

The script copies the native source under `builds/`, applies [the browser patch](meridian-web.patch) with Git, runs [compile.sh](compile.sh) and prints the path to the resulting `web` folder. It leaves the original C++ files alone. Compilation needs no evaluation network. Running a search does.

The release used Emscripten SDK commit `5ae2b4675db7bf3f066f9b2c74f6e45837e2c0dd`. These SHA-256 digests identify the files we tested.

| File | SHA-256 |
| --- | --- |
| meridian.wasm | `0a210fabfaa1b1319d06aebdb72a7d7ab80f0179ab9d5f70f24c63880cd062a6` |
| meridian.js | `1cb4a50b44c306852a08bfe7145a5b63725d88564ff20ff799791aeba04d8b49` |
| worker.js | `28b248a002af9933063a1adfd59acbbd34cb2fad625846a63d11ecb88968660f` |
| nn-68c2eb0df1cd.nnue | `68c2eb0df1cdb6bf15a51d3515c914965d0f4428402c6ff76e4914843eb629c8` |

## Use the worker in a site

Serve all three browser files in the same directory over HTTPS or loopback, with the WebAssembly MIME type `application/wasm`. The example expects a local copy of the [CC0 network](https://media.githubusercontent.com/media/official-stockfish/networks/26c8300a37af2bb59bc25d7e69b26e7aa7159295/nn-68c2eb0df1cd.nnue) in that directory. Run the snippet as a module in a page alongside those files. It transfers the verified bytes once, then exchanges one UCI string per message.

```js
const response = await fetch('./nn-68c2eb0df1cd.nnue')
if (!response.ok) throw Error('Could not load the evaluation file')
const net = await response.arrayBuffer()
const digest = await crypto.subtle.digest('SHA-256', net)
const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('')
if (hex !== '68c2eb0df1cdb6bf15a51d3515c914965d0f4428402c6ff76e4914843eb629c8') {
  throw Error('Network hash mismatch')
}
const worker = new Worker('./worker.js')
worker.onmessage = ({data}) => {
  if (data === 'uciok') {
    worker.postMessage('setoption name Hash value 32')
    worker.postMessage('ucinewgame')
    worker.postMessage('isready')
  }
  if (data === 'readyok') {
    worker.postMessage('position startpos moves e2e4')
    worker.postMessage('go movetime 1000')
  }
  if (data.startsWith('bestmove ') || data.startsWith('club-error ')) {
    console.log(data)
    worker.terminate()
  }
}
worker.postMessage(net, [net])
worker.postMessage('uci')
```

Meridian runs synchronously inside one worker. Use a bounded search. To cancel immediately, terminate the worker and create a new one. The [Blunder Club client](https://blunderclub.devs.li/club-client.zip) includes a complete integration.

## Build the offline board

The offline ZIP opens directly from disk. A small wrapper passes the compiled WebAssembly module to the loader and reads the evaluation file in blocks from the local assets folder. It verifies the full network digest before play. All 138,360,528 network bytes are included.

From a fresh checkout after the web build, use Python 3.9 or later, npm and curl. The command below expects exactly one `builds/web-*` directory.

```sh
curl -fL https://media.githubusercontent.com/media/official-stockfish/networks/26c8300a37af2bb59bc25d7e69b26e7aa7159295/nn-68c2eb0df1cd.nnue -o nn-68c2eb0df1cd.nnue
npm install --prefix builds/deps --ignore-scripts --no-audit --no-fund chess.js@1.4.0
python3 offline/package.py builds/web-*/tree/web nn-68c2eb0df1cd.nnue builds/deps/node_modules/chess.js/dist/cjs/chess.js builds/kit --zip
```

The [packager](../offline/package.py) verifies the network and chess.js against their release hashes. It copies the [listed source files](../offline/source-files.txt) into the output. Open `builds/kit/Meridian-1.0-Offline/Meridian.html` to play. The distributable archive is beside that folder.

If you already have the extracted offline release, enter its `source` folder. It contains the original `chess.js` file. Restore the network and rebuild with a locally installed Emscripten toolchain.

```sh
python3 offline/network.py ../assets
bash build.sh web
python3 offline/package.py builds/web-*/tree/web nn-68c2eb0df1cd.nnue chess.js builds/kit --zip
```

## Credits

The offline interface uses the club's piece designs and [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0) for move legality and PGN export. See its [BSD license](../offline/chess-LICENSE.txt), the [runtime notices](../licenses) and the [engine license](../Copying.txt).
