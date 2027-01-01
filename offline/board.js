// Meridian Offline 1.0, Blunder Club, 1 January 2027. GPL-3.0-or-later.
// Club piece silhouettes adapted from Blunder Club's PixelPiece.tsx.
'use strict'
const forms = {
    p: 'M10 42Q10 35 16 33L19 24A9 9 0 1 1 29 24L32 33Q38 35 38 42Z',
    n: 'M7 42Q9 33 19 29Q25 26 23 18Q20 25 14 24L9 29Q4 28 4 22L12 12L14 4L19 8Q34 5 39 22L39 35L42 42Z',
    r: 'M6 42V36L12 33L14 19L7 15V6H15V11H20V6H28V11H33V6H41V15L34 19L36 33L42 36V42Z',
    b: 'M7 42Q7 36 15 34L18 28Q4 21 24 4Q44 21 30 28L33 34Q41 36 41 42Z',
    q: 'M6 42Q7 37 12 34L6 13L17 21L16 8L22 17L24 5L26 17L32 8L31 21L42 13L36 34Q41 37 42 42Z',
    k: 'M7 42Q7 37 12 34L6 21Q4 10 21 15L22 11H17V7H22V3H26V7H31V11H26L27 15Q44 10 42 21L36 34Q41 37 41 42Z',
}

const $ = id => document.getElementById(id)
const labels = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king' }
const marks = {
  p:'M19 25H29', n:'M26 14Q32 18 32 26L31 31M10 21L9 22',
  b:'M17 13L25 21M18 28H30', k:'M24 18V29M17 23H31',
  q:'M16 26L24 29L32 26', r:'M13 18H35M21 29V26Q24 21 27 26V29Z'
}
function glyph({type,color}) {
  const white = color === 'w', fill = white ? '#fffbed' : '#172133'
  const accent = white ? '#192235' : '#ccdfd8'
  const eyes = type === 'n' ? '<circle cx="18" cy="15" r="1.65" fill="'+accent+'" stroke="none"/>' : ''
  const tips = type === 'q' ? [[6,13],[16,8],[24,5],[32,8],[42,13]].map(
    ([x,y]) => '<circle cx="'+x+'" cy="'+y+'" r="2.45" fill="'+fill+'" stroke="#10192b" stroke-width="1.5"/>'
  ).join('') : ''
  return '<svg viewBox="0 0 48 48" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="'+forms[type]+'" stroke="#11192b" stroke-width="2.15" fill="'+fill+'"/>' +
    '<path d="'+marks[type]+' '+('pb'.includes(type)?'M16 35H32':'M13 35H35')+'" fill="none" stroke="'+accent+'" stroke-width="1.9"/>' +
    eyes + tips + '</svg>'
}
const game = new Chess()
const board = $('board')
const squares = Array.from({length:64}, () => {
  const b = document.createElement('button')
  b.draggable = false
  board.append(b)
  return b
})
const colorName = color => color === 'w' ? 'White' : 'Black'
const other = color => color === 'w' ? 'b' : 'w'
const timeLabel = ms => ms < 1000 ? ms+' ms' : (ms/1000)+' s'
const startSquare = i => 'abcdefgh'[i%8] + (8 - Math.floor(i/8))
const bySquare = sq => squares.find(b => b.dataset.square === sq)

let human = 'w', flipped = false, millis = 1000, stamp = new Date()
let selected = '', cursor = 'e2', pending = null, drag = null
let ready = false, thinking = false, engine = null, timeout = 0, model
let errorMessage = '', startup = 'Reading the local network…', fraction = 0
let analysis = '', lastMove = '', lastHistory = '', line = []
const turnOK = () => game.turn() === human && !game.isGameOver()
const playable = () => ready && !thinking && turnOK() && !pending

function result() {
  if (game.isCheckmate()) return [game.turn() === 'w' ? '0-1':'1-0', game.turn() === human ? 'Meridian wins':'You win', 'Checkmate']
  if (game.isStalemate()) return ['1/2-1/2', 'Draw', 'Stalemate']
  if (game.isInsufficientMaterial()) return ['1/2-1/2', 'Draw', 'Insufficient material']
  if (game.isThreefoldRepetition()) return ['1/2-1/2', 'Draw', 'Threefold repetition']
  if (game.isDrawByFiftyMoves()) return ['1/2-1/2', 'Draw', 'Fifty-move rule']
  return ['*', '', '']
}

function notice() {
  let [ending, title, info] = result()
  let show = false
  if (ending !== '*') info += ' · ' + ending
  else if (errorMessage) {
    title = 'Engine unavailable'
    info = errorMessage
  } else if (!ready) {
    title = 'Loading Meridian…'
    info = startup
    show = true
  } else if (thinking) {
    title = 'Meridian is thinking…'
    info = analysis || timeLabel(millis)+' per move · Full strength'
  } else {
    title = game.inCheck() ? 'You’re in check' : 'Your move'
    info = lastMove ? 'Meridian played '+lastMove+' · '+colorName(human)+' to move' :
      'Play as '+colorName(human)+' · Select a piece to begin'
    if (selected) info = 'Choose a highlighted square or select another piece.'
  }
  $('status').textContent = title
  $('detail').textContent = info
  $('retry').hidden = !errorMessage
  $('progress').hidden = !show
  $('progress').firstElementChild.style.width = Math.max(2,100*fraction)+'%'
}

function render() {
  const can = playable()
  const legal = new Set(selected && can ? game.moves({square:selected,verbose:true}).map(m=>m.to) : [])
  const last = line.at(-1)
  const check = game.inCheck()
  for (let i=0; i<64; i++) {
    const sq = startSquare(flipped ? 63-i:i), piece = game.get(sq), b = squares[i]
    b.dataset.square = sq
    b.tabIndex = sq === cursor ? 0 : -1
    b.className = [
      'sq', (i%8+Math.floor(i/8))%2 ? 'dark':'',
      last && (sq===last.from || sq===last.to) ? 'last':'',
      piece ? 'occupied':'', can && piece?.color===human ? 'play':'',
      sq===selected ? 'selected':'', legal.has(sq) ? 'target':'',
      check && piece?.type==='k' && piece.color===game.turn() ? 'check':''
    ].filter(Boolean).join(' ')
    const name = piece ? colorName(piece.color)+' '+labels[piece.type] : 'empty'
    b.setAttribute('aria-label',sq+', '+name+(legal.has(sq)?', legal destination':''))
    b.setAttribute('aria-pressed',sq===selected)
    const html = (i%8===0 ? '<i class="rank">'+sq[1]+'</i>':'') +
      (i>55 ? '<i class="file">'+sq[0]+'</i>':'') + (piece ? glyph(piece) : '')
    if (b.paint !== html) {
      b.innerHTML = html
      b.paint = html
    }
  }
  for (const where of ['top','bottom']) {
    const color = (where==='top') === flipped ? 'w' : 'b', you = color===human
    const label = you ? 'You':'Meridian'
    const hint = colorName(color) + (you ? '' : ' · '+timeLabel(millis)+'/move')
    $(where).innerHTML = '<span class="'+(color==='w'?'white':'black')+'"></span><strong>'+label+'</strong><small>'+hint+'</small>'
    $(where).classList.toggle('active',game.turn()===color && !game.isGameOver())
  }
  $('save').disabled = !line.length
  $('undo').disabled = !line.some(m=>m.color===human)
  const history = line.map(m=>m.san).join(' ')
  if (lastHistory !== history || !$('moves').innerHTML) {
    const list = $('moves')
    lastHistory = history
    let html = ''
    for (let i=0; i<line.length; i+=2) {
      const move = j => '<span class="'+(j===line.length-1?'now':'')+'">'+(line[j]?.san || '')+'</span>'
      html += '<div class="row"><small>'+(i/2+1)+'.</small>'+move(i)+move(i+1)+'</div>'
    }
    list.innerHTML = html || '<div class="empty">Your moves and Meridian’s replies<br>will appear here.</div>'
    list.scrollTop = list.scrollHeight
  }
  notice()
}

function discardDrag() {
  if (drag) {
    drag.ghost?.remove()
    drag.button.classList.remove('moving')
    drag = null
  }
}
function play(from,to,promotion) {
  discardDrag()
  const move = game.move({from,to,promotion})
  line.push(move)
  selected = ''
  cursor = to
  lastMove = move.color===human ? '' : move.san
  if (game.turn()!==human && !game.isGameOver()) search()
  render()
}
function choose(sq) {
  if (!playable() || !sq) return
  cursor = sq
  if (selected && selected !== sq) {
    const moves = game.moves({square:selected,verbose:true}).filter(m=>m.to===sq)
    if (moves.length===1) return play(selected,sq)
    if (moves.length>1) {
      pending = {from:selected,to:sq}
      const choices = $('choices')
      choices.replaceChildren()
      for (const type of 'qrbn') {
        const b = document.createElement('button')
        b.setAttribute('aria-label',labels[type])
        b.innerHTML = glyph({type,color:human})
        b.onclick = () => {
          const move = pending
          pending = null
          $('promotion').close()
          play(move.from,move.to,type)
        }
        choices.append(b)
      }
      $('promotion').showModal()
      return
    }
  }
  selected = selected!==sq && game.get(sq)?.color === human ? sq:''
  render()
}
board.addEventListener('pointerdown', e=>{
  const b = e.target.closest('.sq')
  if (!playable() || !b || e.button!==0 || !e.isPrimary) return
  e.preventDefault()
  discardDrag()
  board.setPointerCapture(e.pointerId)
  drag = {button:b,from:b.dataset.square,id:e.pointerId,x:e.clientX,y:e.clientY}
})
board.addEventListener('pointermove', e=>{
  if (!drag || drag.id!==e.pointerId) return
  if (!drag.ghost && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5) {
    const piece = game.get(drag.from)
    if (piece?.color!==human) return
    selected = drag.from
    render()
    const ghost = drag.button.querySelector('svg').cloneNode(true)
    ghost.classList.add('ghost')
    const size = drag.button.getBoundingClientRect().width*.94+'px'
    ghost.style.width = ghost.style.height = size
    drag.ghost = ghost
    drag.button.classList.add('moving')
    document.body.append(ghost)
  }
  if (drag.ghost) {
    drag.ghost.style.left = e.clientX+'px'
    drag.ghost.style.top = e.clientY+'px'
  }
})
board.addEventListener('pointerup', e=>{
  if (!drag || drag.id!==e.pointerId) return
  const dest = document.elementFromPoint(e.clientX,e.clientY)?.closest('.sq')?.dataset.square
  const ok = drag.ghost ? dest!==drag.from : dest===drag.from
  discardDrag()
  if (ok) choose(dest)
})
board.addEventListener('lostpointercapture',discardDrag)
board.addEventListener('pointercancel',discardDrag)
board.addEventListener('click', e=>{
  if (e.detail===0) choose(e.target.closest('.sq')?.dataset.square)
})
board.addEventListener('keydown',e=>{
  const i = squares.indexOf(e.target)
  if (e.key==='Escape') { selected=''; render(); return }
  if (i<0 || !['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)) return
  e.preventDefault()
  const step = {ArrowLeft:i%8?-1:0,ArrowRight:i%8!==7?1:0,ArrowDown:i<56?8:0,ArrowUp:i>7?-8:0}[e.key]
  const b = squares[i+step]
  cursor = b.dataset.square
  render()
  b.focus()
})

function resetEngine() {
  clearTimeout(timeout)
  if (engine) engine.terminate()
  engine = null
  ready = thinking = false
}
function failed(message) {
  resetEngine()
  errorMessage = message
  render()
}
function search() {
  if (!ready || thinking || game.turn()===human || game.isGameOver()) return
  thinking = true
  analysis = ''
  const moves = line.map(m => m.from+m.to+(m.promotion||'')).join(' ')
  engine.postMessage('position startpos'+(moves?' moves '+moves:''))
  engine.postMessage('go movetime '+millis)
  timeout = setTimeout(()=>failed('The search timed out. Retry to keep this position.'),millis+20000)
}
function launch() {
  resetEngine()
  errorMessage = ''
  startup = 'Starting the local engine…'
  fraction = 1
  render()
  try {
    const url = URL.createObjectURL(new Blob([window.meridianWorker],{type:'text/javascript'}))
    const worker = new Worker(url)
    engine = worker
    URL.revokeObjectURL(url)
    timeout = setTimeout(()=>failed('Startup timed out. Close unused tabs and retry.'),45000)
    worker.onerror = e=>{
      if (worker===engine) failed('Use a current desktop browser with WebAssembly SIMD enabled.')
    }
    worker.onmessage = ({data})=>{
      if (engine!==worker || typeof data!=='string') return
      if (data.startsWith('club-error')) return failed(data.slice(11))
      if (data==='uciok') {
        worker.postMessage('setoption name Hash value 32')
        worker.postMessage('ucinewgame')
        worker.postMessage('isready')
      } else if (data==='readyok') {
        clearTimeout(timeout)
        ready = true
        search()
        render()
      } else if (thinking && data.startsWith('info depth ')) {
        const depth = data.match(/\bdepth (\d+)/)?.[1]
        const nodes = data.match(/\bnodes (\d+)/)?.[1]
        if (depth && nodes) {
          analysis = 'Depth '+depth+' · '+Number(nodes).toLocaleString()+' nodes'
          notice()
        }
      } else if (thinking && data.startsWith('bestmove ')) {
        clearTimeout(timeout)
        thinking = false
        const best = data.split(' ')[1]
        const legal = game.moves({verbose:true}).find(m=>m.from+m.to+(m.promotion||'')===best)
        if (!legal) return failed('The move could not be verified. Retry this position.')
        play(legal.from,legal.to,legal.promotion)
      }
    }
    const bytes = model.slice().buffer
    worker.postMessage(bytes,[bytes])
    worker.postMessage('uci')
  } catch {
    failed('This browser could not start the local worker. Try a recent desktop browser.')
  }
}

async function boot() {
  if (model) return launch()
  errorMessage = ''
  fraction = 0
  startup = 'Reading the local network…'
  render()
  try {
    const bytes = new Uint8Array(138360528)
    let offset = 0
    window.meridianChunk = data => {
      const raw = atob(data)
      for (let i=0;i<raw.length;i++) bytes[offset++]=raw.charCodeAt(i)
    }
    const count = window.meridianChunks
    for (let i=0;i<count;i++) {
      await new Promise((resolve,reject)=>{
        const s = document.createElement('script')
        s.src = 'assets/net-'+i+'.js'
        s.onload = ()=>{s.remove();resolve()}
        s.onerror = ()=>{s.remove();reject(new Error('Missing file'))}
        document.head.append(s)
      })
      fraction = (i+1) / count
      notice()
    }
    delete window.meridianChunk
    if (offset!==bytes.length || !window.meridianWorker) throw Error('Missing network bytes')
    startup = 'Checking network integrity…'
    notice()
    const digest = await crypto.subtle.digest('SHA-256',bytes)
    const sha = Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
    if (sha!=='68c2eb0df1cdb6bf15a51d3515c914965d0f4428402c6ff76e4914843eb629c8') throw Error('Bad network')
    model = bytes
    launch()
  } catch {
    delete window.meridianChunk
    failed('Extract the entire ZIP and keep the assets folder next to Meridian.html. Use a current desktop browser.')
  }
}

$('retry').onclick = boot
$('flip').onclick = ()=>{
  discardDrag()
  flipped = !flipped
  selected = ''
  render()
}
$('undo').onclick = ()=>{
  if (!line.some(m=>m.color===human)) return
  discardDrag()
  const restart = thinking || !!errorMessage
  if (restart) resetEngine()
  let undone
  do {
    undone = game.undo()
    line.pop()
  } while (line.length && undone.color!==human)
  cursor = undone.from
  selected = ''
  lastMove = line.at(-1)?.san || ''
  render()
  if (restart) boot()
}
$('new').onclick = ()=>{
  $('warning').hidden = !line.length && !thinking
  $('time').value = String(millis)
  document.querySelector('input[name="color"][value="'+human+'"]').checked = true
  $('setup').showModal()
}
$('cancel').onclick = ()=>$('setup').close()
$('keep').onclick = ()=>$('promotion').close()
$('promotion').onclose = ()=>{
  if (pending) { pending=null; selected=''; render() }
}
$('start').onclick = ()=>{
  $('setup').close()
  discardDrag()
  const side = document.querySelector('input[name="color"]:checked').value
  human = side==='r' ? (Math.random()<.5?'w':'b') : side
  flipped = human==='b'
  millis = Number($('time').value)
  game.reset()
  stamp = new Date()
  line = []
  selected = lastMove = ''
  cursor = human==='w'?'e2':'e7'
  if (thinking || errorMessage) return boot()
  if (ready) {
    engine.postMessage('ucinewgame')
    search()
  }
  render()
}
$('save').onclick = ()=>{
  const date = stamp.toISOString().slice(0,10)
  const player = color=>human===color?'Player':'Meridian 1.0'
  for (const [key,value] of Object.entries({
    Event:'Blunder Club offline game',Site:'Local',Date:date.replaceAll('-','.'),Round:'1',
    White:player('w'),Black:player('b'),Result:result()[0],TimeControl:'-',
    EngineMoveTime:millis+' ms'
  })) game.setHeader(key,value)
  const file = new Blob([game.pgn({maxWidth:80})+'\n'],{type:'application/x-chess-pgn'})
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = 'Meridian-'+date+'.pgn'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
window.addEventListener('pagehide',resetEngine)
window.addEventListener('pageshow',e=>{if (e.persisted) boot()})
boot()
