// The carriage, stood up around you.
// Every surface is cut from the team's own layers (see README). Units are pixels of the original 1920 x 1080 art.
// x is left/right, y is up from the floor, s is how far along the train you are. Forward is -z.
const World = (() => {
  const T = THREE;
  const SEG = 1920, X0 = 231, BAYS = 3, L = SEG * (BAYS - 1) + 1694 - X0; // one carriage, wall to wall
  const HW = 590, AISLE = 210, TOP = 815, CEIL = 884, IN = 500, FLOOR = 920; // half width, aisle edge, wall top, ceiling height, ceiling half width, art row of the floor line
  const GAP = 170, AWAY = 4300, NEXT = L + GAP; // the dark joint between two carriages
  const NIGHT = 0x0b1018, TUBES = [729, 2649, 4569]; // the game camera's background colour; ceiling lights
  const Y = y => FLOOR - y, sL = (x, b = 0) => x - X0 + b * SEG, sR = (x, b = 0) => 1689 - x + b * SEG; // art pixels to places, left and right wall
  const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = k => k * k * (3 - 2 * k);

  /* ---------- pictures ---------- */
  const FILES = ['wall', 'floor', 'ceiling', 'seats', 'cutouts', 'front', 'sign', 'swag', 'cables', 'chain'], tex = {};
  function load(onProgress) {
    let n = 0; const l = new T.TextureLoader();
    return Promise.all(FILES.map(f => new Promise(ok => { const done = () => { onProgress(++n / FILES.length); ok(); }; const t = tex[f] = l.load('art/' + f + '.webp', done, undefined, done); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = T.RepeatWrapping; })));
  }
  const lit = (map, o = {}) => new T.MeshLambertMaterial({ map: tex[map], dithering: true, ...o });
  function shade(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t; }

  /* ---------- a small mesh builder: quads with a normal and art coordinates ---------- */
  function builder() {
    const p = [], n = [], u = [], uv = (x, y) => [x / 1920, 1 - y / 1080];
    const tri = (a, b, c, N, A, B, C) => {
      const x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (x * N[0] + y * N[1] + z * N[2] < 0) [b, c, B, C] = [c, b, C, B];
      p.push(...a, ...b, ...c); n.push(...N, ...N, ...N); u.push(...A, ...B, ...C);
    };
    return {
      uv, quad(a, b, c, d, N, A, B, C, E) { tri(a, b, c, N, A, B, C); tri(a, c, d, N, A, C, E); }, // corners go round; art corners match them
      done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); return g; },
    };
  }

  /* ---------- the parts ---------- */
  const part = {}; // geometry shared by both carriages
  // d is -1 for the left wall, 1 for the right
  const along = d => s => d < 0 ? X0 + s : 1689 + SEG * BAYS - s; // which column of the art is at s

  function wall(d) {
    const b = builder(), uv = b.uv, X = d * HW, u = along(d), low = 937;
    b.quad([X, Y(low), 0], [X, Y(low), -L], [X, TOP, -L], [X, TOP, 0], [-d, 0, 0], uv(u(0), low), uv(u(L), low), uv(u(L), 105), uv(u(0), 105));
    b.quad([X, TOP, 0], [X, TOP, -L], [d * IN, CEIL, -L], [d * IN, CEIL, 0], [-d * .6, -.8, 0], uv(u(0), 104), uv(u(L), 104), uv(u(L), 63), uv(u(0), 63)); // the band that leans in to the ceiling
    return b.done();
  }
  function floor() { const b = builder(), a = X0 / SEG, c = (X0 + L) / SEG; b.quad([-HW, 0, 0], [HW, 0, 0], [HW, 0, -L], [-HW, 0, -L], [0, 1, 0], [a, 1], [a, 0], [c, 0], [c, 1]); return b.done(); }
  function ceiling() {
    const b = builder();
    for (const d of [-1, 1]) { const u = s => along(d)(s) / SEG; b.quad([d * IN, CEIL, 0], [d * IN, CEIL, -L], [0, CEIL, -L], [0, CEIL, 0], [0, -1, 0], [u(0), 0], [u(L), 0], [u(L), 1], [u(0), 1]); }
    return b.done();
  }
  function tube(s) { // the lit panels, separate so they can flicker
    const b = builder();
    for (const d of [-1, 1]) { const u = q => along(d)(q) / SEG, a = s - 172, z = s + 172, X = q => d * IN * q; b.quad([X(.81), CEIL - 1, -a], [X(.81), CEIL - 1, -z], [X(.27), CEIL - 1, -z], [X(.27), CEIL - 1, -a], [0, -1, 0], [u(a), .19], [u(z), .19], [u(z), .73], [u(a), .73]); }
    return b.done();
  }
  // Seats: the drawn outline, given the depth of a real seat. The sides take the colour just inside the pen line.
  function furniture(d) {
    const b = builder(), uv = b.uv, S = d < 0 ? sL : sR, X = d * AISLE, far = d * (HW - 2);
    for (let bay = 0; bay < BAYS; bay++) {
      for (const o of SEATS) {
        const xs = o.map(q => q[0]), ys = o.map(q => q[1]), x0 = Math.min(...xs) - 2, x1 = Math.max(...xs) + 2, y0 = Math.min(...ys) - 2, y1 = Math.max(...ys) + 2;
        b.quad([X, Y(y1), -S(x0, bay)], [X, Y(y1), -S(x1, bay)], [X, Y(y0), -S(x1, bay)], [X, Y(y0), -S(x0, bay)], [-d, 0, 0], uv(x0, y1), uv(x1, y1), uv(x1, y0), uv(x0, y0));
        const turn = o.reduce((q, a, i) => { const c = o[(i + 1) % o.length]; return q + a[0] * c[1] - c[0] * a[1]; }, 0) > 0 ? 1 : -1;
        o.forEach((a, i) => {
          const c = o[(i + 1) % o.length], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = dy / l * turn, ny = -dx / l * turn;
          const under = ny > .5, A = under ? uv(900, 806) : uv(a[0] - nx * 6, a[1] - ny * 6), C = under ? A : uv(c[0] - nx * 6, c[1] - ny * 6);
          b.quad([X, Y(a[1]), -S(a[0], bay)], [X, Y(c[1]), -S(c[0], bay)], [far, Y(c[1]), -S(c[0], bay)], [far, Y(a[1]), -S(a[0], bay)], [0, -ny, d * nx], A, C, C, A);
        });
      }
      const x0 = 1564, x1 = 1667, y0 = 234, y1 = 406, wallX = d * HW, F = wallX - d * 46, za = -S(x0, bay), zb = -S(x1, bay); // call box
      b.quad([F, Y(y1), za], [F, Y(y1), zb], [F, Y(y0), zb], [F, Y(y0), za], [-d, 0, 0], uv(x0 + 1, y1 - 1), uv(x1 - 1, y1 - 1), uv(x1 - 1, y0 + 1), uv(x0 + 1, y0 + 1));
      b.quad([F, Y(y0), za], [F, Y(y0), zb], [wallX, Y(y0), zb], [wallX, Y(y0), za], [0, 1, 0], uv(1590, 246), uv(1640, 246), uv(1640, 252), uv(1590, 252));
      b.quad([F, Y(y1), za], [F, Y(y1), zb], [wallX, Y(y1), zb], [wallX, Y(y1), za], [0, -1, 0], uv(1580, 399), uv(1650, 399), uv(1650, 402), uv(1580, 402));
      for (const [z, x] of [[za, 1571], [zb, 1659]]) b.quad([F, Y(y1), z], [F, Y(y0), z], [wallX, Y(y0), z], [wallX, Y(y1), z], [0, 0, (z === za) === (d < 0) ? 1 : -1], uv(x, 395), uv(x, 285), uv(x + 2, 285), uv(x + 2, 395));
    }
    for (const [y, r, v0, v1] of [[94, 10, 85, 103], [160, 3, 158, 162]]) for (let i = 0; i < 10; i++) { // the hand rail and the wire below it
      const P = q => [d * AISLE + Math.cos(q) * r, Y(y) + Math.sin(q) * r], a = i / 10 * 2 * Math.PI, c = (i + 1) / 10 * 2 * Math.PI, A = P(a), C = P(c), m = (a + c) / 2, V = q => v0 + (v1 - v0) * (.5 - Math.sin(q) * .5);
      b.quad([A[0], A[1], 0], [A[0], A[1], -L], [C[0], C[1], -L], [C[0], C[1], 0], [Math.cos(m), Math.sin(m), 0], uv(660, V(a)), uv(700, V(a)), uv(700, V(c)), uv(660, V(c)));
    }
    return b.done();
  }
  // The wall at each end, with the door you walk through. All of it is the drawn side door and the wall beside it.
  function gateWall() {
    const b = builder(), uv = b.uv, put = (xa, xb, ya, yb, ua, ub, va = ya, vb = yb) => b.quad([xa, Y(yb), 0], [xb, Y(yb), 0], [xb, Y(ya), 0], [xa, Y(ya), 0], [0, 0, 1], uv(ua, vb), uv(ub, vb), uv(ub, va), uv(ua, va));
    put(-HW, -226, 105, 937, 234, 566); put(226, HW, 105, 937, 1352, 1688); put(-226, 226, 105, 160, 1694, 2146); put(-HW, HW, 36, 105, 300, 1480, 64, 104);
    put(-226, -204, 160, 937, 1694, 1716); put(204, 226, 160, 937, 2124, 2146); return b.done();
  }
  function leaf(i) { const b = builder(), a = i ? 0 : -204; b.quad([a, Y(937), 0], [a + 204, Y(937), 0], [a + 204, Y(160), 0], [a, Y(160), 0], [0, 0, 1], b.uv(1920 + a, 937), b.uv(2124 + a, 937), b.uv(2124 + a, 160), b.uv(1920 + a, 160)); return b.done(); }
  function joint() { // the ribbed dark tunnel between carriages
    const b = builder(), z = -GAP;
    for (const d of [-1, 1]) b.quad([d * 226, -16, 0], [d * 226, -16, z], [d * 226, 770, z], [d * 226, 770, 0], [-d, 0, 0], b.uv(560, 101), b.uv(800, 101), b.uv(800, 66), b.uv(560, 66));
    b.quad([-226, 770, 0], [226, 770, 0], [226, 770, z], [-226, 770, z], [0, -1, 0], b.uv(560, 101), b.uv(560, 66), b.uv(800, 66), b.uv(800, 101));
    b.quad([-226, -1, 0], [226, -1, 0], [226, -1, z], [-226, -1, z], [0, 1, 0], b.uv(300, 100), b.uv(520, 100), b.uv(520, 68), b.uv(300, 68)); return b.done();
  }
  // Round things (poles, seat legs, straps) are cut-outs that always turn to face you.
  const CUT = []; // [x, s, centre column, half width, top, bottom, swings]
  for (let bay = 0; bay < BAYS; bay++) {
    for (const x of [371, 565, 812, 976, 1205, 1376, 1539]) CUT.push({ px: x, bay, u: [140, 194], v: [0, 136], top: 82, swing: x * .7 + bay });
    for (const x of [392, 810, 1119, 1530]) CUT.push({ px: x, bay, u: [140, 184], v: [200, 310], top: 824, back: 150 });
    CUT.push({ px: 222, bay, u: [0, 64], v: [0, 916], top: 36 }, { px: 1701, bay, u: [68, 134], v: [0, 916], top: 36 });
  }
  function cutouts(d) {
    const n = CUT.length, g = new T.BufferGeometry(), P = new Float32Array(n * 12), N = new Float32Array(n * 12), U = new Float32Array(n * 8), I = [], S = d < 0 ? sL : sR;
    const list = CUT.map((c, i) => {
      const f = d > 0 ? [c.u[1], c.u[0]] : c.u; U.set([f[0] / 256, 1 - c.v[0] / 1024, f[1] / 256, 1 - c.v[0] / 1024, f[1] / 256, 1 - c.v[1] / 1024, f[0] / 256, 1 - c.v[1] / 1024], i * 8); const k = i * 4; I.push(k, k + 2, k + 1, k, k + 3, k + 2);
      return { x: d * (AISLE + (c.back || 0)), s: S(c.px, c.bay), w: (c.u[1] - c.u[0]) / 2, top: Y(c.top), h: c.v[1] - c.v[0], swing: c.swing };
    });
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I);
    const m = new T.Mesh(g, mats.cut); m.frustumCulled = false; m.renderOrder = 2;
    m.userData.face = (cx, cs, t, sway) => { // where you are, in this carriage's own space
      list.forEach((q, i) => {
        const dx = cx - q.x, dz = q.s - cs, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, rx = nz * q.w, rz = -nx * q.w, a = q.swing === undefined ? 0 : (Math.sin(t * 1.9 + q.swing * .35) * .075 + Math.sin(t * .7 + q.swing) * .03) * sway, ox = Math.sin(a) * q.h, y1 = q.top - Math.cos(a) * q.h, ux = nz * ox, uz = -nx * ox;
        P.set([q.x - rx, q.top, -q.s - rz, q.x + rx, q.top, -q.s + rz, q.x + rx + ux, y1, -q.s + rz + uz, q.x - rx + ux, y1, -q.s - rz + uz], i * 12);
        for (let j = 0; j < 4; j++) N.set([nx * .75, .5, nz * .75], i * 12 + j * 3);
      });
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    };
    return m;
  }

  /* ---------- putting a carriage together ---------- */
  let mats, scene, cam, gl, here, next, lamps = [], ambient, exhibit, yard, W = 1, H = 1, glow, button; const tint = new T.Color();
  const mesh = (g, m, order = 0) => { const q = new T.Mesh(g, m); q.renderOrder = order; return q; };
  function gate() {
    const g = new T.Group(), leaves = [0, 1].map(i => { const m = mesh(part.leaf[i], mats.leaf); m.position.z = -16; g.add(m); return m; }), jamb = new T.MeshLambertMaterial({ color: 0x232a30 });
    g.add(mesh(part.gate, mats.wall)); for (const [x, w, y, h] of [[-206, 4, 380, 770], [206, 4, 380, 770], [0, 412, 762, 4]]) { const q = mesh(new T.BoxGeometry(w, h, 34), jamb); q.position.set(x, y, -17); g.add(q); }
    g.userData.open = (k, shake = 0) => { leaves[0].position.x = -202 * k + shake; leaves[1].position.x = 202 * k + shake; }; return g;
  }
  function carriage() {
    const g = new T.Group(), near = new T.Group(), far = new T.Group(), cut = [cutouts(-1), cutouts(1)], end = gate(), start = gate();
    far.add(mesh(part.wall[0], mats.wall), mesh(part.seats[0], mats.seats, 1), mesh(part.dark[0], mats.dark, 1), mesh(part.pane[0], mats.pane, 1), cut[0]);
    near.add(mesh(part.wall[1], mats.wall), mesh(part.seats[1], mats.seats, 1), mesh(part.dark[1], mats.dark, 1), mesh(part.pane[1], mats.pane, 1), cut[1]);
    const tubes = TUBES.map((s, i) => mesh(part.tube[i], new T.MeshBasicMaterial({ map: tex.ceiling }))), props = new T.Group(), bellows = mesh(part.joint, mats.joint);
    end.position.z = bellows.position.z = -L; start.rotation.y = Math.PI;
    g.add(far, near, mesh(part.floor, mats.floor), mesh(part.ceiling, mats.ceiling), ...tubes, end, start, props, bellows); scene.add(g);
    return { group: g, near, far, cut, tubes, end, start, props, bellows, level: [1, 1, 1], page: '' };
  }
  function hang(file, w, h, x, s, { scale = 1, turn = 0, y = CEIL + 6 } = {}) { const m = mesh(new T.PlaneGeometry(w * scale, h * scale), new T.MeshBasicMaterial({ map: tex[file], transparent: true, side: T.DoubleSide, depthWrite: false }), 3); m.position.set(x, y - h * scale / 2, -s); m.rotation.y = turn; m.userData.turned = !!turn; return m; }

  // The name, painted on the wall and worn away by the wall's own stains.
  function title(w) {
    const c = document.createElement('canvas'), t = new T.CanvasTexture(c), h = w * .27; c.width = 2048; c.height = 553; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16;
    const img = new Image(), draw = () => {
      const g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 2048, 553); g.font = '900 690px "Sofia Sans Extra Condensed","Arial Narrow",Impact,sans-serif'; g.fillStyle = '#efeadb';
      const m = g.measureText('TERMINAL'), a = m.actualBoundingBoxAscent; g.save(); g.scale(2048 / m.width, 545 / a); g.fillText('TERMINAL', 0, a); g.restore();
      if (img.width) { g.globalCompositeOperation = 'destination-out'; g.drawImage(img, 0, 90, 2048, 463); g.globalAlpha = .7; g.save(); g.scale(-1, -1); g.drawImage(img, -2048, -330, 2048, 330); g.restore(); g.globalAlpha = 1; }
      t.needsUpdate = true;
    };
    img.onload = img.onerror = () => document.fonts.load('900 60px "Sofia Sans Extra Condensed"', 'TERMINAL').then(draw, draw); img.src = 'art/stains.webp';
    const q = mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .16 }), 1); q.position.set(-HW + 3, 372 + h / 2, -729); q.rotation.y = Math.PI / 2; return q;
  }
  const titleWidth = () => Math.min(1420, .86 * W / H * (W / H < .95 ? 1640 : 1050));
  // What makes each page's carriage its own: which lights work and what hangs from the ceiling.
  const LOOKS = {
    home: { level: [1, 1, 1], add: p => p.add(title(named = titleWidth()), hang('cables', 687, 456, 95, 990, { turn: Math.PI / 2, scale: .62 }), hang('chain', 38, 318, 120, 330, { turn: Math.PI / 2 }), hang('swag', 1284, 292, 0, 2010, { scale: .92 }), hang('sign', 300, 440, 40, 3480, { scale: .56 })) },
    story: { level: [1, .5, 1.35], add: p => p.add(hang('sign', 300, 440, -70, 1500, { scale: .6 }), hang('swag', 1284, 292, 0, 2360, { scale: .92 }), hang('cables', 687, 456, 150, 3120, { scale: .8 }), hang('chain', 38, 318, -96, 3706, { scale: 1.25, y: CEIL + 30, turn: Math.PI / 2 }), hang('swag', 1284, 292, 0, 4270, { scale: .92 })) },
    play: { level: [1, 1, 1], add: p => p.add(hang('cables', 687, 456, 120, 2300, { scale: .7 }), hang('swag', 1284, 292, 0, 3800, { scale: .92 })) },
    art: { level: [1, 1, 1], add: p => p.add(hang('swag', 1284, 292, 0, 1750, { scale: .92 }), hang('sign', 300, 440, -60, 3050, { scale: .56 })) },
    off: { level: [.35, .5, 1.3], add: p => p.add(hang('swag', 1284, 292, 0, 1500, { scale: .92 }), hang('cables', 687, 456, -140, 2500, { scale: .8 })) },
  };
  function dress(c, page) {
    if (c.page === page && page !== 'home') return; c.page = page;
    c.props.children.slice().forEach(m => { c.props.remove(m); m.geometry.dispose(); }); const l = LOOKS[page] || LOOKS.play; c.level = l.level; l.add(c.props);
  }

  async function init(canvas, onProgress) {
    gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = T.NoToneMapping; gl.setClearColor(NIGHT);
    await load(onProgress);
    mats = {
      wall: lit('wall'), floor: lit('floor'), ceiling: lit('ceiling'), leaf: lit('wall', { side: T.DoubleSide }), joint: lit('wall', { color: 0x8c9398 }),
      seats: lit('seats', { transparent: true, alphaTest: .35 }), cut: lit('cutouts', { transparent: true, alphaTest: .3, side: T.DoubleSide }),
      dark: new T.MeshBasicMaterial({ color: 0x05080c, transparent: true, depthWrite: false, alphaMap: shade(4, 128, g => { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 4, 128); }), opacity: .62 }),
      pane: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: 0xbfd2d8, opacity: .3, map: shade(1024, 4, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 4); for (const [x, w, a] of [[170, 120, .9], [560, 70, .45], [860, 150, .7]]) { const q = g.createLinearGradient(x - w, 0, x + w, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - w, 0, 2 * w, 4); } }) }),
    };
    const strip = d => { const b = builder(), a = d * (AISLE - 30), z = d * HW; // soft shade under the seats and along the foot of the wall
      b.quad([z, 2, 0], [z, 2, -L], [a, 2, -L], [a, 2, 0], [0, 1, 0], [0, 1], [1, 1], [1, 0], [0, 0]); b.quad([z - d * 2, 0, 0], [z - d * 2, 0, -L], [z - d * 2, 170, -L], [z - d * 2, 170, 0], [-d, 0, 0], [0, 1], [1, 1], [1, 0], [0, 0]); return b.done(); };
    const pane = d => { const b = builder(), u = along(d); for (let i = 0; i < BAYS; i++) { const S = d < 0 ? sL : sR, a = S(590, i), c = S(1328, i), X = d * (HW - 2); b.quad([X, Y(544), -a], [X, Y(544), -c], [X, Y(274), -c], [X, Y(274), -a], [-d, 0, 0], [a / 3000, 0], [c / 3000, 0], [c / 3000, 1], [a / 3000, 1]); } return b.done(); };
    Object.assign(part, { wall: [wall(-1), wall(1)], seats: [furniture(-1), furniture(1)], dark: [strip(-1), strip(1)], pane: [pane(-1), pane(1)], floor: floor(), ceiling: ceiling(), tube: TUBES.map(tube), gate: gateWall(), leaf: [leaf(0), leaf(1)], joint: joint() });
    scene = new T.Scene(); scene.fog = new T.Fog(NIGHT, 1200, 7600); cam = new T.PerspectiveCamera(60, 1, 5, 30000); cam.rotation.order = 'YXZ';
    ambient = new T.AmbientLight(0x9cb4c0, .5); scene.add(ambient); lamps = [0, 1, 2, 3, 4].map(() => { const p = new T.PointLight(0xfff2d6, 0, 0, 1.5); scene.add(p); return p; });
    here = carriage(); next = carriage();
    // the drawing itself, flat, for the art page
    exhibit = new T.Group(); ['wall', 'seats', 'front'].forEach((f, i) => { const m = mesh(new T.PlaneGeometry(1920, 1080), new T.MeshBasicMaterial({ map: tex[f], transparent: i > 0, fog: false, depthWrite: !i, side: T.DoubleSide }), i); m.rotation.y = Math.PI / 2; exhibit.add(m); }); exhibit.position.set(-HW, FLOOR - 540, -2649); exhibit.visible = false; scene.add(exhibit);
    // outside: the back of the last carriage and the ground you step down on to
    yard = new T.Group(); const b = builder(), uv = b.uv, put = (xa, xb, ya, yb, ua, ub) => b.quad([xa, Y(yb), 0], [xb, Y(yb), 0], [xb, Y(ya), 0], [xa, Y(ya), 0], [0, 0, -1], uv(ua, yb), uv(ub, yb), uv(ub, ya), uv(ua, ya)); put(-HW - 24, -226, 4, 937, 236, 566); put(226, HW + 24, 4, 937, 1352, 1688); put(-226, 226, 4, 160, 1694, 2146); put(-226, -204, 160, 937, 1694, 1716); put(204, 226, 160, 937, 2124, 2146);
    yard.add(mesh(b.done(), lit('wall', { color: 0xaab4b8 }))); const f = builder(); f.quad([-3840, -18, 9600], [3840, -18, 9600], [3840, -18, -6000], [-3840, -18, -6000], [0, 1, 0], [0, -8.1], [6.5, -8.1], [6.5, 5.1], [0, 5.1]); const ground = mesh(f.done(), lit('floor')); ground.position.z = -30; yard.add(ground); yard.userData.back = yard.children[0]; yard.children[0].position.z = -40; yard.position.z = -L; yard.visible = false; scene.add(yard);
    // the red light on the call box
    glow = new T.Sprite(new T.SpriteMaterial({ blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, map: shade(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,120,90,1)'); q.addColorStop(.25, 'rgba(255,60,30,.55)'); q.addColorStop(1, 'rgba(255,40,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }) })); glow.scale.set(260, 260, 1); glow.renderOrder = 4; scene.add(glow);
    button = new T.PointLight(0xff5a38, 0, 900, 1.4); scene.add(button);
    size();
  }
  let sharp = 1; // drops on slow phones, so the walk stays smooth
  let named = 0; // how wide the title was painted
  function size(k) { if (!cam) return; if (k) sharp = clamp(sharp * k, .5, 1); W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75) * sharp); gl.setSize(W, H, false); cam.aspect = W / H; if (!k && here?.page === 'home' && Math.abs(titleWidth() - named) > 30) dress(here, 'home'); }
  // walk through the door: the carriage ahead becomes the one you are in (or the one behind does, going back)
  function swap() { [here, next] = [next, here]; }

  /* ---------- one frame ---------- */
  function draw(v) {
    const { t, still } = v, power = v.power ?? 1;
    const back = v.behind ? 1 : 0; // the second carriage sits behind you when you are going back
    here.group.position.z = v.gone * AWAY; next.group.position.z = back ? NEXT : -NEXT;
    const outdoors = v.yard; next.group.visible = !v.exhibit && !outdoors && v.neighbour; here.group.visible = !v.exhibit; yard.visible = outdoors && !v.exhibit; here.bellows.visible = !outdoors; next.bellows.visible = true; yard.userData.back.position.z = -40 + here.group.position.z;
    exhibit.visible = !!v.exhibit; exhibit.children.forEach((m, i) => { m.position.x = [0, 520, 1080][i] * v.apart + i * 2; m.material.color.setScalar(power); });
    for (const c of [here, next]) { c.near.visible = !v.out; }
    // walls come in when you panic
    const tight = 1 - .17 * v.fear; here.group.scale.x = next.group.scale.x = tight;
    (back ? next : here).end.userData.open(v.gate, v.shake); (back ? here : next).start.userData.open(v.gate, 0); (back ? here : next).end.userData.open(0); (back ? next : here).start.userData.open(0);
    // lights: three in this carriage, two in the next
    const c9 = t % 9, dip = still ? 1 : (c9 > 6.2 && c9 < 6.32) || (c9 > 6.7 && c9 < 6.84) ? .25 : 1;
    const lampAt = (l, c, i, k) => { const f = c.level[i] * power * (i === 1 ? dip : 1) * (1 - .2 * v.fear) * k; l.position.set(0, 770, c.group.position.z - TUBES[i]); l.intensity = f * 37000; };
    lampAt(lamps[0], here, 0, 1); lampAt(lamps[1], here, 1, 1); lampAt(lamps[2], here, 2, 1); lampAt(lamps[3], next, back ? 2 : 0, next.group.visible ? 1 : 0); lampAt(lamps[4], next, back ? 1 : 1, next.group.visible ? .8 : 0);
    if (outdoors) { const l = lamps[4]; l.position.set(120, 1000, -L - 880); l.intensity = 40000 * power; }
    for (const c of [here, next]) c.tubes.forEach((m, i) => m.material.color.setScalar((.1 + .9 * Math.min(1, c.level[i]) * (i === 1 ? dip : 1)) * (.12 + .88 * power)));
    ambient.intensity = (.74 - .24 * v.fear) * (.2 + .8 * power) * (outdoors && v.s > L ? .5 : 1);
    scene.fog.near = v.out ? 9000 : outdoors && v.s > L ? 2600 : 1200; scene.fog.far = v.out ? 30000 : outdoors && v.s > L ? 22000 : mix(7600, 9000, v.fear);
    mats.pane.map.offset.x = still ? 0 : (mats.pane.map.offset.x + v.dt * -.55 * v.train) % 1; mats.pane.opacity = .3 * v.train * power;
    // the call box
    const bs = sL(1616, 0); glow.position.set((-HW + 52) * tight, Y(362), -bs); glow.material.opacity = here.page === 'play' && !v.exhibit && !v.out ? .12 + .5 * v.lamp : 0; glow.scale.setScalar(120 + 200 * v.lamp); button.position.set(-HW + 200, Y(362), -bs); button.intensity = here.page === 'play' ? v.lamp * 5200 : 0;
    // you
    const x = v.x * (v.out ? 1 : tight); cam.position.set(x, v.y, -v.s); cam.rotation.set(v.pitch, v.yaw, v.roll || 0); cam.fov = v.fov; cam.setViewOffset(W, H, -v.sx * W, v.sy * H, W, H); cam.updateProjectionMatrix();
    for (const [c, off] of [[here, -v.gone * AWAY], [next, back ? -NEXT : NEXT]]) if (c.group.visible) c.cut.forEach(m => m.userData.face(x / (v.out ? 1 : tight), v.s - off, t + (c === next ? 5 : 0), still ? 0 : .35 + .65 * v.train));
    // hanging things that face the wall would be a thin line from the aisle, so they fade as you turn away
    here.props.children.forEach(m => { if (m.userData.turned) m.material.opacity = clamp((Math.abs(Math.sin(v.yaw)) - .35) * 3); });
    tint.setHex(v.exhibit ? 0x8f948a : NIGHT); if (v.exhibit) tint.multiplyScalar(power); gl.setClearColor(tint);
    gl.render(scene, cam);
  }
  // where a point of a flat layer lands on the screen, for its label
  function spot(i, ax, ay) { const p = new T.Vector3(ax - 960, 540 - ay, 0); exhibit.children[i].updateWorldMatrix(true, false); p.applyMatrix4(exhibit.children[i].matrixWorld).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
  return { init, size, draw, swap, spot, dress: (which, page) => dress(which === 'here' ? here : next, page), L, NEXT, GAP, HW, sL, sR, mix, clamp, ease, get tall() { return W / H < .95; } };
})();
