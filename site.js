// Moving through the train: one step per scroll, swipe or key press, and a door between every two pages.
const Site = (() => {
  const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)], root = document.documentElement;
  const ORDER = ['home', 'story', 'play', 'art', 'off'], FILE = { home: 'index.html', story: 'story.html', play: 'play.html', art: 'art.html', off: 'get-off.html' };
  const { mix, clamp, ease } = World, keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  let still = keep.get('still') ? keep.get('still') === '1' : matchMedia('(prefers-reduced-motion:reduce)').matches;

  const BASE = { x: 0, y: 615, s: 300, yaw: 0, pitch: -.02, fov: 62, sx: 0, sy: 0, fear: 0, out: 0, apart: 0, gone: 0, gate: 0, exhibit: 0, slow: 0 };
  const TALL = { fov: 74, sx: 0, sy: .1 }; // phones: a wider lens, and the picture sits above the text
  const env = { t: 0, dt: 0, power: 0, shake: 0, lamp: 0, train: 1, neighbour: true, behind: false, yard: false };
  let page, at = 0, stops = [], pose = { ...BASE }, busy = true, queued = 0, wanted = '', tweens = [], rate = 1, pressed = false, lean = 0, leanTo = 0;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };

  const view = (p, i) => { const v = VIEWS[p][i]; return { ...BASE, ...v, ...(World.tall ? { ...TALL, ...(v.fov && !v.tall?.fov ? { fov: Math.min(80, v.fov * 1.2) } : {}), ...(v.tall || {}) } : {}) }; };

  /* ---------- time ---------- */
  const tween = (time, step) => new Promise(ok => tweens.push({ time, step, ok, k: 0 }));
  function run(dt) { for (const w of tweens.slice()) { w.k = Math.min(1, w.k + dt * rate / w.time); w.step(w.k); if (w.k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.ok(); } } }

  /* ---------- walking ---------- */
  const inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, span = (k, a, b) => ease(clamp((k - a) / (b - a)));
  // From one place to another the way a person would: turn to face the way you are going, walk, turn to look.
  function along(a, b, k) {
    const far = Math.abs(b.s - a.s) > 420 && !a.out && !b.out, e = inOut(k), q = {};
    for (const n in BASE) q[n] = mix(a[n], b[n], e);
    q.exhibit = a.exhibit; q.out = a.out && b.out ? 1 : 0;
    if (far) {
      const ahead = b.yaw > 3 || a.yaw > 3 ? 0 : span(k, 0, .3) * (1 - span(k, .6, 1));
      q.yaw = mix(mix(a.yaw, b.yaw, span(k, .25, .9)), 0, ahead); q.pitch = mix(q.pitch, -.03, ahead); q.s = mix(a.s, b.s, inOut(clamp((k - .06) / .9))); q.x = mix(q.x, 0, ahead * .8); q.sx = q.sx * (1 - ahead * .5);
    }
    return q;
  }
  const pace = (a, b) => b.slow || (a.slow && a.out ? 1.5 : clamp(.75 + Math.hypot(b.s - a.s, b.x - a.x) / 1500 + Math.abs(b.yaw - a.yaw) * .28, .9, 2.4));

  /* ---------- text and HUD ---------- */
  const hide = () => stops.forEach(e => e.classList.remove('on'));
  function reveal(i) { if (stops[i].classList.contains('on')) return; hide(); stops[i].classList.add('on'); }
  function goal(i) {
    at = i; pressed = false; const e = stops[i], n = ORDER.indexOf(page);
    $('#goal').textContent = e.dataset.goal; $('#bar').style.transform = `scaleX(${(i + 1) / stops.length})`;
    $('#go span').textContent = e.dataset.press || e.dataset.next; $('#back').disabled = !n && !i;
    $('.line').style.setProperty('--at', n + (n < 4 ? i / stops.length : 0));
    $('#hint').hidden = !!(n || i);
  }
  const pulse = (() => { // the heart line from the game's HUD, drawn live
    const c = $('#pulse'), g = c.getContext('2d'), w = c.width, h = c.height, trace = new Float32Array(w).fill(0); let x = 0, beat = 0, shown = 88, word = '';
    const wave = p => p < .05 ? p / .05 : p < .13 ? 1 - (p - .05) / .08 * 1.55 : p < .18 ? -.55 + (p - .13) / .05 * .55 : 0;
    return dt => {
      const to = 88 + 66 * pose.fear; shown += (to - shown) * Math.min(1, dt * 1.6);
      const n = Math.max(1, Math.round(dt * 90)); for (let i = 0; i < n; i++) { beat = (beat + dt / n * shown / 60) % 1; trace[x] = wave(beat); x = (x + 1) % w; }
      const col = shown > 128 ? '#e0523d' : shown > 104 ? '#d9b65a' : '#83d6a8'; g.clearRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 3.5; g.lineJoin = 'round'; g.beginPath();
      for (let i = 0, on = false; i < w; i++) { if ((x - i + w) % w > w - 12) { on = false; continue; } const y = h * .6 - trace[i] * h * .54; on ? g.lineTo(i, y) : g.moveTo(i, y); on = true; } g.stroke();
      const t = Math.round(shown) + ' BPM', m = shown > 128 ? 'PANIC' : shown > 104 ? 'UNEASY' : 'CALM'; if (t + m !== word) { word = t + m; $('#bpm').textContent = t; $('#mood').textContent = m; $('.vitals').style.color = col; }
    };
  })();
  const began = Date.now(); let minute = -1;
  function clock() { const m = 17 + Math.floor((Date.now() - began) / 60000); if (m === minute) return; minute = m; $('#clock').textContent = String(2 + Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') + ' AM'; }

  /* ---------- the moves ---------- */
  const wall = s => ({ ...BASE, x: 330, y: 560, s: clamp(s, 720, 4580), yaw: LEFT, pitch: -.03, fov: 54 }), SIDE = () => ({ ...BASE, x: 2750, y: 430, s: 2649, yaw: LEFT, pitch: 0, fov: World.tall ? 36 : 22, out: 1, sy: World.tall ? .13 : 0 });
  async function act(fn) { if (busy) return; busy = true; root.classList.add('moving'); try { await fn(); } finally { free(); } }
  function free() { // whatever you asked for while something was still moving happens now
    busy = false; rate = 1; root.classList.remove('moving'); const w = wanted, q = queued; wanted = ''; queued = 0; if (w) visit(w); else if (q) step(q);
  }
  const flick = k => k < .1 ? 0 : k < .17 ? .75 : k < .32 ? .06 : k < .4 ? .9 : k < .5 ? .3 : 1; // a tube catching
  async function cut(fn) { hide(); await tween(.22, k => env.power = 1 - k); fn(); await tween(still ? .25 : .9, k => env.power = still ? k : flick(k)); }

  async function walk(i) {
    const a = { ...pose }, b = view(page, i); goal(i);
    if (still) return cut(() => { pose = { ...b, exhibit: b.exhibit }; reveal(i); });
    hide();
    if (page === 'off' && (a.s > World.L) !== (b.s > World.L)) return offTrain(a, b, i);
    if (page === 'off' && a.gone !== b.gone) return depart(a, b, i);
    // The side view: turn to the wall first, then step back through the other one.
    if (b.out && !a.out && !b.exhibit) { const w = wall(a.s + 430); await tween(.95, k => pose = along(a, w, k)); return tween(b.slow, k => { pose = { ...along(w, b, k), out: 1 }; if (k > .7) reveal(i); }); }
    if (a.out && !b.out && !a.exhibit) { const w = wall(b.s); await tween(1.5, k => pose = { ...along(a, w, k), out: 1 }); return tween(pace(w, b), k => { pose = along(w, b, k); if (k > .6) reveal(i); }); }
    if (b.exhibit && !a.exhibit) { // step out to the side, then swap the room for the flat drawings it was made from
      const side = SIDE(), w = wall(a.s + 430);
      await tween(.95, k => pose = along(a, w, k)); await tween(1.4, k => pose = { ...along(w, side, k), out: 1 }); await tween(.16, k => env.power = 1 - k); pose = { ...side, exhibit: 1 }; await tween(.16, k => env.power = k); reveal(i);
      return tween(1.8, k => { pose = along({ ...side, exhibit: 1 }, b, k); });
    }
    if (a.exhibit && !b.exhibit) { const side = SIDE(); await tween(1, k => { pose = along(a, side, k); pose.exhibit = 1; }); await tween(.14, k => env.power = 1 - k); pose = { ...side }; await tween(.14, k => env.power = k); const w = wall(b.s); await tween(1.3, k => pose = { ...along(side, w, k), out: 1 }); return tween(pace(w, b), k => { pose = along(w, b, k); if (k > .65) reveal(i); }); }
    return tween(pace(a, b), k => { pose = along(a, b, k); if (k > .72) reveal(i); });
  }
  const rattle = () => tween(.25, k => env.shake = k < 1 ? (Math.random() * 2 - 1) * 8.6 : 0); // DoorRattle.cs: a quarter of a second, 0.08 units
  // Through a door into another page. dir 1 goes forward, -1 back. The pages are already loaded, so the door never opens on to nothing.
  async function through(dir, to, i) {
    const doc = await ready(to); if (!doc) { location.href = FILE[to]; return; }
    if (still || pose.s > World.L) return cut(() => { env.yard = to === 'off'; World.dress('here', to); setPage(to, doc); goal(i); pose = view(to, i); env.shake = env.lamp = 0; reveal(i); if (!still) setTimeout(() => World.dress('next', ORDER[ORDER.indexOf(to) + 1] || 'off'), 400); });
    hide(); World.dress('next', to); env.yard = false; const N = World.NEXT * dir, b = view(to, i); let a = { ...pose }, shift = 0; env.behind = dir < 0;
    if (dir > 0 && World.L - a.s > 2700) { // a long way from the door: the lights drop out, and you are nearly there
      const m = { ...BASE, fov: a.out ? 62 : Math.min(a.fov, 74), sx: 0, s: a.s + 500 }; if (!a.out) await tween(.5, k => pose = along(a, m, k)); await tween(.1, k => env.power = 1 - k); a = { ...BASE, s: World.L - 1750 }; pose = { ...a }; await tween(.12, k => env.power = k);
    }
    if (dir > 0) await rattle();
    const end = { ...b, s: b.s + N }, time = dir > 0 ? clamp(1.5 + (end.s - a.s) / 1500, 2, 3) : clamp(1.4 + (a.s - end.s) / 2400, 1.8, 2.8);
    await tween(time, k => {
      const q = along(a, end, k); env.gate = dir > 0 ? inOut(clamp(k * time / .8)) : 1 - span(k, .62, .92);
      if (!shift && (dir > 0 ? q.s > World.L + World.GAP / 2 : q.s < -World.GAP / 2)) { shift = N; World.swap(); env.behind = dir > 0; setPage(to, doc); goal(i); }
      pose = { ...q, s: q.s - shift, gate: 0 }; if (k > .84) reveal(i);
    });
    env.gate = 0; env.behind = false; env.yard = to === 'off'; const n = ORDER.indexOf(to); World.dress('next', ORDER[n + 1] || 'off');
  }
  async function offTrain(a, b, i) { // the last door, and looking back at the train
    if (b.s > a.s) { await rattle(); await tween(.35, () => {}); await rattle(); return tween(b.slow, k => { const turn = span(k, .4, .74), out = k < .5 ? .52 * span(k, .1, .56) / span(.5, .1, .56) : .52 + .48 * span(k, .5, 1); pose = { ...along(a, b, k), s: mix(a.s, b.s, out), yaw: Math.PI * turn, x: Math.sin(turn * Math.PI) * 60, pitch: mix(a.pitch, b.pitch, turn), sx: mix(a.sx, b.sx, turn) * (1 - Math.sin(Math.PI * clamp(k * 1.3)) * .6), gate: inOut(clamp(k * b.slow / .8)) }; if (k > .82) reveal(i); }); }
    return tween(2.4, k => { const turn = span(k, 0, .4); pose = { ...along(a, b, k), yaw: Math.PI * (1 - turn), s: mix(a.s, b.s, span(k, .25, .95)), gate: 1 - span(k, .75, 1) }; if (k > .85) reveal(i); });
  }
  const depart = (a, b, i) => b.gone ? tween(b.slow, k => { pose = { ...along(a, b, k), gate: 1, gone: Math.pow(clamp((k - .08) / .92), 1.9) }; if (k > .45) reveal(i); }) : tween(1.6, k => { pose = { ...along(a, b, k), gone: 1 - inOut(clamp(k / .92)), gate: 1 }; if (k > .7) reveal(i); });
  async function press() { // the call box
    pressed = true; $('#go span').textContent = stops[at].dataset.next; stops[at].classList.add('done');
    await tween(.12, k => env.lamp = k); if (!still) await tween(.5, k => env.power = k < .3 ? .15 : k < .45 ? .8 : k < .6 ? .3 : 1); await tween(1.2, k => env.lamp = 1 - .6 * k);
  }
  function step(dir) {
    if (busy) { queued = dir; rate = 2.2; return; }
    if (dir > 0 && stops[at].dataset.press && !pressed) return act(press);
    if (dir > 0 && at < stops.length - 1) return act(() => walk(at + 1)); if (dir < 0 && at) return act(() => walk(at - 1));
    const n = ORDER.indexOf(page) + dir; if (n < 0) return; const to = ORDER[n] || 'home'; act(() => through(dir, to, dir > 0 ? 0 : VIEWS[to].length - 1));
  }
  const visit = to => { if (busy) { wanted = to; rate = 2.2; return; } if (to === page) { if (at) act(() => walk(0)); return; } act(() => through(1, to, 0)); };

  /* ---------- pages ---------- */
  const docs = {};
  const ready = p => docs[p] ||= fetch(FILE[p]).then(r => r.ok ? r.text() : Promise.reject()).then(t => new DOMParser().parseFromString(t, 'text/html')).catch(() => (docs[p] = null));
  function setPage(p, doc, push = true) {
    page = p; if (doc) { const m = document.importNode(doc.querySelector('main'), true); $('main').replaceWith(m); document.title = doc.title; }
    document.body.dataset.page = p; stops = $$('main .stop'); $$('.line a').forEach((a, i) => ORDER[i] === p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); fill();
    if (doc && push) try { history.pushState({ p }, '', FILE[p]); } catch {}
  }
  const fromPath = () => ORDER.find(p => location.pathname.endsWith(FILE[p])) || 'home';
  function fill() { // links, trailer and screenshots from settings.js
    if (SITE.itch) $$('[data-play]').forEach(e => { const l = document.createElement('a'); l.className = 'btn'; l.href = SITE.itch; l.target = '_blank'; l.rel = 'noopener'; l.textContent = 'Play on itch.io'; e.replaceWith(l); });
    $$('[data-extras]').forEach(e => { e.replaceChildren(); const add = (t, k) => { const b = document.createElement('button'); b.className = 'btn plain'; b.type = 'button'; b.textContent = t; b.dataset.open = k; e.append(b); }; if (/^[\w-]{6,}$/.test(SITE.trailer)) add('Watch the trailer', 'trailer'); if (SITE.screenshots.length) add('Screenshots', 'shots'); });
  }
  function open(kind) {
    const d = $('#show'), box = $('div', d); box.replaceChildren(); box.className = kind;
    if (kind === 'trailer') { const f = document.createElement('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + SITE.trailer; f.title = 'Terminal trailer'; f.allow = 'fullscreen'; box.append(f); }
    else SITE.screenshots.forEach(s => { const i = new Image(); i.src = 'art/' + s; i.alt = 'Screenshot from Terminal'; box.append(i); });
    d.showModal(); d.onclose = () => box.replaceChildren();
  }
  // the bag: two slots, the same rule as Inventory.cs
  function bag(b) {
    const w = b.closest('.bag'), items = $$('[data-item]', w), slots = $$('.slot', w), held = items.filter(i => i.getAttribute('aria-pressed') === 'true'), say = $('.say', w), on = b.getAttribute('aria-pressed') === 'true';
    if (!on && held.length >= slots.length) { say.textContent = 'Bag is full. Put something down first.'; w.classList.remove('full'); void w.offsetWidth; w.classList.add('full'); return; }
    b.setAttribute('aria-pressed', !on); say.textContent = (on ? 'Dropped ' : 'Picked up ') + b.dataset.item + '.'; const now = items.filter(i => i.getAttribute('aria-pressed') === 'true'); slots.forEach((s, i) => { s.textContent = now[i]?.dataset.item || ''; s.classList.toggle('has', !!now[i]); });
  }

  /* ---------- hands ---------- */
  function hands() {
    $('#go').onclick = () => step(1); $('#back').onclick = () => step(-1);
    addEventListener('click', e => {
      const o = e.target.closest?.('[data-open]'), i = e.target.closest?.('[data-item]'), l = e.target.closest?.('a[data-go]'); if (o) return open(o.dataset.open); if (i) return bag(i);
      if (!l || e.metaKey || e.ctrlKey || e.shiftKey) return; const p = ORDER.find(q => FILE[q] === l.getAttribute('href')); if (p) { e.preventDefault(); visit(p); }
    });
    addEventListener('keydown', e => {
      if ($('#show').open || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(), own = e.target.closest?.('a,button');
      if (e.repeat && k !== 'arrowdown' && k !== 'arrowup') return; if (own && (k === 'enter' || k === ' ')) return;
      if (['e', 'enter', ' ', 'arrowdown', 'arrowright', 'pagedown', 'w', 'd'].includes(k)) { e.preventDefault(); if (!e.repeat || !busy) step(1); } else if (['arrowup', 'arrowleft', 'pageup', 's', 'a'].includes(k)) { e.preventDefault(); if (!e.repeat || !busy) step(-1); }
    });
    // Wheel and trackpad: one push, one step. The long tail of a trackpad swipe is ignored.
    let lastWheel = 0, size = 0, sum = 0, stepped = 0;
    addEventListener('wheel', e => {
      if ($('#show').open || e.ctrlKey) return; if (scrollable(e.target, e.deltaY)) return; e.preventDefault(); const now = performance.now(), d = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 600 : 1), fresh = now - lastWheel > 160, harder = Math.abs(d) > size * 1.6 + 12; lastWheel = now;
      if (fresh) sum = 0; size = fresh ? Math.abs(d) : Math.max(Math.abs(d), size * .92); if (now - stepped < 420) return; if (busy) { if ((fresh || harder) && Math.abs(d) > 30) { stepped = now; step(Math.sign(d)); } return; }
      if (sum === Infinity && !harder) return; if (sum === Infinity) sum = 0; sum += d; if (Math.abs(sum) > 36) { const s = Math.sign(sum); sum = Infinity; stepped = now; step(s); }
    }, { passive: false });
    const scrollable = (e, d) => { for (; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return d > 0 ? e.scrollTop + e.clientHeight < e.scrollHeight - 1 : e.scrollTop > 0; return false; };
    let from = null; // a finger: the view leans with it, then takes the step
    addEventListener('touchstart', e => { from = e.touches.length === 1 && !$('#show').open ? { y: e.touches[0].clientY, x: e.touches[0].clientX, el: e.target, t: performance.now() } : null; }, { passive: true });
    addEventListener('touchmove', e => { if (!from) return; const d = from.y - e.touches[0].clientY; if (scrollable(from.el, d)) { from = null; leanTo = 0; return; } if (e.cancelable) e.preventDefault(); leanTo = busy ? 0 : clamp(d / innerHeight * 1.6, -.5, .5); }, { passive: false });
    const lift = e => { if (!from) return; const c = e.changedTouches[0], d = from.y - c.clientY, dx = from.x - c.clientX, quick = performance.now() - from.t < 260; leanTo = 0; if (Math.abs(d) > (quick ? 24 : 56) && Math.abs(d) > Math.abs(dx) * .8) step(Math.sign(d)); from = null; };
    addEventListener('touchend', lift, { passive: true }); addEventListener('touchcancel', () => { from = null; leanTo = 0; }, { passive: true });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; } });
    addEventListener('popstate', function back() { if (busy) return setTimeout(back, 120); const p = fromPath(); if (p !== page) act(async () => { const doc = await ready(p); if (!doc) return location.reload(); await cut(() => { env.yard = p === 'off'; env.behind = false; env.gate = 0; World.dress('here', p); setPage(p, doc, false); goal(0); pose = view(p, 0); reveal(0); }); }); });
    addEventListener('resize', () => { World.size(); if (!busy) pose = view(page, at); });
    const m = $('#motion'), say = () => { m.setAttribute('aria-pressed', still); m.textContent = still ? 'Motion is off' : 'Motion is on'; }; say(); m.onclick = () => { still = !still; keep.set('still', still ? '1' : '0'); say(); };
    $('#show button').onclick = () => $('#show').close();
  }

  /* ---------- every frame ---------- */
  let last = 0, manual = false, dist = 0, lastS = 0, lastX = 0, fearCss = -1;
  function paint(dt) {
    env.t += dt; env.dt = dt; run(dt); const t = env.t, f = pose.fear; lean += (leanTo - lean) * Math.min(1, dt * 12); look.x += (look.tx - look.x) * Math.min(1, dt * 4); look.y += (look.ty - look.y) * Math.min(1, dt * 4);
    env.train += ((page === 'off' ? 0 : 1) - env.train) * Math.min(1, dt * .9);
    let go = Math.hypot(pose.s - lastS, pose.x - lastX); if (go > 900 || pose.out) go = 0; lastS = pose.s; lastX = pose.x; dist += go; const v = still ? 0 : clamp(go / Math.max(dt, .001) / 900), sway = still || pose.out ? 0 : 1; // footsteps, breath, the train
    const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw), m = still ? 0 : pose.out ? .25 : 1;
    World.draw({
      ...pose, ...env, still, gate: Math.max(env.gate || 0, pose.gate), x: pose.x - s * lean * 170 + Math.sin(dist / 290 * Math.PI) * 7 * v + Math.sin(t * .9) * 2.2 * sway * env.train, s: pose.s + c * lean * 240,
      y: pose.y - (1 - Math.cos(dist / 145 * Math.PI)) * 6.5 * v + Math.sin(t * (1.5 + 1.7 * f)) * (2.2 + 7 * f) * sway, yaw: pose.yaw - look.x * .07 * m, pitch: pose.pitch - look.y * .04 * m + Math.sin(t * 1.1) * .0025 * sway, roll: (Math.sin(t * .83) * (.002 + .014 * f) + Math.sin(dist / 290 * Math.PI) * .004 * v) * sway, fov: pose.fov + Math.sin(t * (1.5 + 1.7 * f)) * 1.6 * f * sway,
    });
    if (Math.abs(f - fearCss) > .01) root.style.setProperty('--fear', (fearCss = f).toFixed(2));
    pulse(dt); clock(); tags();
  }
  function tags() { // names of the flat layers, on the art page
    const g = $$('.tag'); if (!g.length) return; const on = pose.exhibit && stops[at]?.contains(g[0]) ? clamp((pose.apart - .6) * 3) : 0; g.forEach(e => { e.style.opacity = on; if (on) { const [i, x, y] = (World.tall && e.dataset.tall || e.dataset.at).split(',').map(Number), q = World.spot(i, x, y), edge = innerWidth - e.firstElementChild.offsetWidth - 10; e.style.transform = `translate(${clamp(q[0], 10, edge).toFixed(1)}px,${q[1].toFixed(1)}px)`; } });
  }
  let slow = 0, seen = 0;
  function frame(ms) {
    requestAnimationFrame(frame); if (manual || document.hidden) { last = ms; return; } const gap = ms - last, dt = Math.min(.1, gap / 1000 || 0); last = ms; paint(dt);
    if (gap < 200) { slow += gap; if (++seen === 45) { if (slow / seen > 26) World.size(.8); slow = seen = 0; } } // under about 38 frames a second: draw fewer pixels
  }

  async function boot() {
    setPage(document.body.dataset.page, null); goal(0);
    if (location.protocol === 'file:') { root.classList.remove('live'); root.classList.add('flat', 'local'); return; } // browsers will not load the pictures from a double-clicked file
    hands();
    try { await World.init($('#view'), k => { $('#load i').style.transform = `scaleX(${k})`; }); } catch (e) { root.classList.remove('live'); root.classList.add('flat'); return; }
    await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]); World.dress('here', page); World.dress('next', ORDER[ORDER.indexOf(page) + 1] || 'off'); pose = view(page, 0); env.yard = page === 'off'; lastS = pose.s; lastX = pose.x;
    await new Promise(r => setTimeout(r, 120)); root.classList.add('lit'); requestAnimationFrame(frame); tween(still ? .3 : 1.25, k => env.power = still ? k : flick(k)).then(() => { reveal(0); free(); }); ORDER.forEach(p => p !== page && ready(p));
  }
  boot();
  return { // for checking a stop without waiting for the walk
    test(i, o = {}) { manual = true; busy = false; tweens = []; env.power = 1; env.train = page === 'off' ? 0 : 1; goal(i); pose = { ...view(page, i), ...o }; lastS = pose.s; lastX = pose.x; hide(); reveal(i); for (let n = 0; n < 40; n++) paint(.03); }, go: step, state: () => ({ page, at, busy }), hold(v) { manual = v; }, tick(n, dt = .033) { manual = true; for (let i = 0; i < n; i++) paint(dt); return new Promise(r => setTimeout(r)); },
  };
})();
