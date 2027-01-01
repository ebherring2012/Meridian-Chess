// Meridian 1.0 Web, Blunder Club, 1 January 2027. GPL-3.0-or-later.
// The app authenticates the model before transferring ownership here.
// A bounded search runs synchronously inside this dedicated worker. The
// game cancels a pending search by terminating the worker and discarding it.
'use strict'
importScripts('meridian.js')
const filename = 'nn-68c2eb0df1cd.nnue'
const output = line => self.postMessage(line)
async function boot(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength !== 138360528) throw Error('Missing model')
  const wasm = await fetch('meridian.wasm')
  if (!wasm.ok) throw Error('Missing code')
  const mod = await MeridianWasm({
    wasmBinary: await wasm.arrayBuffer(),
    print: output,
    printErr: msg => output('info string ' + msg),
  })
  mod.FS.writeFile('/' + filename, new Uint8Array(buffer), { canOwn: true })
  mod._meridian_init()
  mod.FS.unlink('/' + filename)
  return mod
}
let initialized = false
let instance
let queue = Promise.resolve()
self.onmessage = ({data}) => {
  queue = queue.then(async () => {
    if (!initialized) {
      initialized = true
      instance = await boot(data)
      return
    }
    if (typeof data !== 'string' || data.length > 32000 || /[\r\n\0]/.test(data)) return
    if (data === 'quit') return close()
    if (!/^(uci|isready|ucinewgame|stop|position (fen|startpos)\b.*|setoption name (Threads|Hash|Ponder|MultiPV|Skill Level|UCI_LimitStrength|Move Overhead|Clear Hash)( value (true|false|\d+))?|go (movetime|depth|nodes|perft) [1-9]\d{0,7})$/.test(data))
      throw Error('Unexpected UCI message')
    instance.ccall('meridian_uci', null, ['string'], [data])
  }).catch(() => {
    output('club-error Meridian could not start or finish its search. Try an up-to-date browser with WebAssembly SIMD and enough available memory.')
    close()
  })
}
