// Where you stand at each stop, page by page. One line here for each <section class="stop"> in the HTML, in order.
// x left/right, y eye height, s how far along the carriage (0 to 5303), yaw turn (+ is left), pitch (+ is up), fov lens,
// sx/sy slide the picture sideways or up so the text never covers the thing you are looking at,
// fear 0 to 1, tall: changes for phones held upright.
const LEFT = Math.PI / 2, RIGHT = -Math.PI / 2;
const VIEWS = {
  home: [
    { x: 440, y: 600, s: 729, yaw: LEFT, pitch: -.05, fov: 54, sy: .105, tall: { x: 500, fov: 74, sy: .1, pitch: -.02 } },
    { s: 300, fov: 62, fear: .18, sx: .13 },
    { x: 60, s: 2330, yaw: .98, pitch: -.03, fov: 58, sx: -.15, tall: { yaw: .8, x: 90, fov: 70 } },
    { s: 4360, pitch: -.05, fov: 60, sx: .15 },
  ],
  story: [
    { s: 260, fov: 62, sx: .13 },
    { s: 1050, fov: 108, fear: 1, slow: 2.6, sx: .1, tall: { fov: 120, sx: 0 } },
    { x: -60, s: 2560, yaw: -1.02, pitch: -.04, fov: 57, fear: .3, sx: .16, tall: { yaw: -1.3, x: -200 } },
    { x: 330, y: 640, s: 3706, yaw: LEFT, pitch: .04, fov: 48, fear: .45, sx: -.15, tall: { fov: 58 } },
    { s: 4360, pitch: -.05, fov: 60, fear: .2, sx: .15 },
  ],
  play: [
    { s: 300, fov: 62, sx: .13 },
    { x: 3000, y: 430, s: 2649, yaw: LEFT, pitch: 0, fov: 24, out: 1, slow: 2, sx: .165, sy: .065, tall: { fov: 33, sx: 0, sy: .15 } },
    { x: 90, y: 585, s: 1384, yaw: LEFT, pitch: -.01, fov: 46, sx: -.17, tall: { x: 30, fov: 52, sy: .2, sx: 0 } },
    { x: -70, y: 640, s: 2330, yaw: -.95, pitch: -.34, fov: 56, sx: .16, tall: { yaw: -1.15 } },
    { x: -318, y: 47, s: 2652, yaw: -1.3, pitch: .05, fov: 72, fear: .55, sx: .08, sy: .1, tall: { fov: 88, sx: 0, sy: .16 } },
    { s: 4360, pitch: -.05, fov: 60, sx: .15 },
  ],
  art: [
    { s: 620, fov: 64, y: 630, sx: .13 },
    { x: 2900, y: 760, s: 1290, yaw: 1.12, pitch: -.1, fov: 31, out: 1, apart: 1, exhibit: 1, sx: .13, sy: .015, tall: { fov: 60, sx: -.015, sy: .15 } },
    { x: 48, y: 470, s: 4830, pitch: -.52, fov: 46, sx: .16, tall: { fov: 58 } },
    { s: 4360, pitch: -.05, fov: 60, sx: .15 },
  ],
  off: [
    { s: 420, fov: 62, sx: .13 },
    { s: 4480, pitch: -.05, fov: 58, sx: .15, fear: .36 },
    { s: 7000, x: 60, y: 600, yaw: Math.PI, pitch: -.1, fov: 46, gate: 1, slow: 3.6, sx: .16, tall: { s: 7200, x: 0, fov: 64 } },
    { s: 7000, x: 60, y: 600, yaw: Math.PI, pitch: -.1, fov: 46, gate: 1, gone: 1, slow: 3.4, sx: .16, tall: { s: 7200, x: 0, fov: 64 } },
  ],
};
