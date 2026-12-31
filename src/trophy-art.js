const mirrored = (svg) => `${svg}<g transform="scale(-1 1)">${svg}</g>`
const fill = (paint) => `fill="url(#trophy-${paint})"`
const line = (color, width) => `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`
const goldLine = (width) => line('#ffc84a', width)
const at = (x, y, svg, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})">${svg}</g>`

const carFromAbove = (paint) => `
  <rect x="-27" y="-13" width="54" height="26" rx="9" ${fill(paint)}/>
  <path d="M-13 -9h7v18h-7q-4-9 0-18zM9-10q8 10 0 20l-5-2v-16z" fill="#1b1838"/>
  <rect x="23" y="-10" width="4" height="6" rx="2" fill="#fff"/><rect x="23" y="4" width="4" height="6" rx="2" fill="#fff"/>`
const carFromSide = (paint) => `
  <path d="M-17 4v-6q0-3 4-3l5-8h13l6 8q6 0 6 5v4z" ${fill(paint)}/>
  <path d="M-6-5l3-5h7l4 5z" fill="#1b1838"/><circle cx="-9" cy="4" r="4" fill="#1b1838"/><circle cx="9" cy="4" r="4" fill="#1b1838"/>`
const heart = 'M0 20C-34-2-22-26-8-23-3-22 0-17 0-14 0-17 3-22 8-23 22-26 34-2 0 20Z'
const checkers = (x, y, size, columns, rows) =>
  Array.from({ length: columns * rows }, (_, i) => [i % columns, Math.floor(i / columns)])
    .filter(([column, row]) => (column + row) % 2)
    .map(([column, row]) => `<rect x="${x + column * size}" y="${y + row * size}" width="${size}" height="${size}" fill="#1b1838"/>`)
    .join('')
const ring = (count, draw) => Array.from({ length: count }, (_, i) => draw((360 / count) * i, i)).join('')

export const paints = {
  gold: ['#fff07a', '#f08a34'],
  silver: ['#ffffff', '#a9b8d6'],
  ink: ['#48427c', '#1b1838'],
  red: ['#ff7a70', '#d42b5a'],
  blue: ['#6bd2ff', '#2f62e8'],
  green: ['#8df5a5', '#1fa67a'],
  pink: ['#ffb0dc', '#d94690'],
  white: ['#ffffff', '#dfe3ff'],
  wood: ['#d99a63', '#8a4f35'],
  orange: ['#ffc061', '#ef6230'],
  cream: ['#fff6df', '#f2c88f'],
}

export const glyphs = {
  spark: '<path d="M0-8Q1-1 8 0 1 1 0 8-1 1-8 0-1-1 0-8Z"/>',
  dash: '<rect x="-1.5" y="-5" width="3" height="10" rx="1.5"/>',
  note: '<path d="M-2-8L6-10V4A3.5 3 0 1 1 3.5 1.5V-5L.5-4V6A3.5 3 0 1 1-2 3.5Z"/>',
  heart: `<path d="${heart}" transform="scale(.36)"/>`,
  check: '<path d="M-7 0L-2 5 7-6" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>',
  drop: '<path d="M0-9Q7 0 5 4A5.5 5.5 0 0 1-5 4Q-7 0 0-9Z"/>',
  leaf: '<path d="M0-9Q9-2 0 9-9-2 0-9Z"/>',
  flake: '<path d="M0-8V8M-7-4L7 4M-7 4L7-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  flower: ring(5, (turn) => `<circle cy="-5" r="3.6" transform="rotate(${turn})"/>`),
  feather: '<path d="M0-11Q8 0 0 9-6 0 0-11ZM-.7 8h1.4v5h-1.4z"/>',
  bone: '<path d="M-6-2A3 3 0 1 0-9 0 3 3 0 1 0-6 2H6A3 3 0 1 0 9 0 3 3 0 1 0 6-2Z"/>',
  paw: '<ellipse cy="3" rx="5" ry="4"/><circle cx="-6" cy="-2" r="2.2"/><circle cx="-2" cy="-5" r="2.2"/><circle cx="2.5" cy="-5" r="2.2"/><circle cx="6" cy="-2" r="2.2"/>',
  cone: '<path d="M-1.5-8h3L5 5h3v3H-8V5h3z"/>',
  pin: '<path fill-rule="evenodd" d="M0 9Q-7 0-6-4A6 6 0 0 1 6-4Q7 0 0 9ZM0-6A2.2 2.2 0 1 0 .1-6Z"/>',
  splat: '<circle r="5"/><circle cx="7" cy="-3" r="2"/><circle cx="-6" cy="-5" r="1.8"/><circle cx="3" cy="8" r="1.6"/>',
  moon: '<path d="M3-8A8 8 0 1 0 8 4 7 7 0 0 1 3-8Z"/>',
  paper: '<path d="M-5-6L4-7 6 5-2 7-4 2Z"/>',
}

const shapes = {
  heart: 'M0 78C-112 6-78-78-26-74-10-72 0-60 0-50 0-60 10-72 26-74 78-78 112 6 0 78Z',
  shield: 'M0-76Q28-58 66-60 72 30 0 80-72 30-66-60-28-58 0-76Z',
  drop: 'M0-92C22-58 68-26 68 16A68 64 0 0 1-68 16C-68-26-22-58 0-92Z',
  house: 'M0-82L76-20V66H-76V-20Z',
  clover: 'M0-52A38 38 0 1 1 52 0 38 38 0 1 1 0 52 38 38 0 1 1-52 0 38 38 0 1 1 0-52Z',
  wall: 'M-74-56H-30V-70H18V-56H74V60H36V72H-22V60H-74Z',
  splat: 'M0-80Q14-54 34-66 58-76 54-48 52-32 74-28 92-14 70 0 54 10 68 30 72 54 46 50 28 46 22 66 6 90-10 68-18 50-38 60-64 66-56 40-52 22-74 16-92-2-68-14-48-22-60-44-62-66-38-58-14-52 0-80Z',
}
const star = (points, depth, turn = 0) => {
  const corners = Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 ? 78 * depth : 78
    const angle = ((turn - 90 + (180 / points) * i) * Math.PI) / 180
    return `${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`
  })
  return `M${corners.join('L')}Z`
}
const polygon = (sides, turn = 0) => star(sides, Math.cos(Math.PI / sides), turn)

export const sunburst = star(9, 0.8)

export const trophyArt = {
  dial: {
    plate: star(12, 0.88),
    colors: ['#5b3df0', '#a13cf0'],
    accent: '#ff4f9a',
    confetti: ['note'],
    parts: [
      { enter: 'grow', delay: 0.95, origin: [26, -16], svg: `<path d="M26-16L46-62" ${line('#dfe6ff', 4)}/><circle cx="46" cy="-62" r="5" ${fill('red')}/>` },
      { enter: 'rise', delay: 0.6, svg: `<rect x="-52" y="-20" width="104" height="66" rx="15" ${fill('gold')}/><rect x="-36" y="44" width="14" height="9" rx="3" ${fill('wood')}/><rect x="22" y="44" width="14" height="9" rx="3" ${fill('wood')}/><rect x="-2" y="-9" width="44" height="21" rx="6" ${fill('cream')}/><path d="M5-3v7M12-1v5M19-3v7M26-1v5M33-3v7" ${line('#c98a55', 2)}/>` },
      { enter: 'pop', loop: 'beat', delay: 0.9, origin: [-26, 14], svg: `<circle cx="-26" cy="14" r="20" ${fill('ink')}/><circle cx="-26" cy="14" r="12" fill="#6f66b8"/><circle cx="-26" cy="14" r="5" fill="#fff07a"/>` },
      { enter: 'fade', loop: 'tune', delay: 1, svg: `<path d="M8-7v17" ${line('#e5314f', 3)}/>` },
      { enter: 'spin', delay: 1.1, origin: [8, 29], svg: `<circle cx="8" cy="29" r="8" ${fill('orange')}/><path d="M8 29v-6" ${line('#fff', 2.5)}/>` },
      { enter: 'spin', delay: 1.2, origin: [32, 29], svg: `<circle cx="32" cy="29" r="8" ${fill('orange')}/><path d="M32 29l5-4" ${line('#fff', 2.5)}/>` },
    ],
  },
  faithful: {
    plate: shapes.heart,
    colors: ['#ff4f8a', '#a92be0'],
    accent: '#ffb347',
    confetti: ['heart', 'note'],
    parts: [
      { enter: 'spin', loop: 'twirl', delay: 0.6, origin: [0, 2], svg: `<circle cy="2" r="37" ${fill('ink')}/><circle cy="2" r="29" ${line('#7f77c4', 1.5)}/><circle cy="2" r="22" ${line('#7f77c4', 1.5)}/><path d="M-22-18A30 30 0 0 1-6-27M22 22A30 30 0 0 1 6 31" ${line('#c9c3ff', 3)}/>` },
      { enter: 'pop', loop: 'beat', delay: 0.95, origin: [0, 2], svg: `<path d="${heart}" transform="translate(0 5) scale(.72)" ${fill('red')}/>` },
      { enter: 'drop', delay: 1.05, svg: `<path d="M-45 4V-6A45 45 0 0 1 45-6V4" ${goldLine(9)}/>${mirrored(`<rect x="-56" y="-4" width="21" height="38" rx="9" ${fill('gold')}/><rect x="-39" y="0" width="8" height="30" rx="4" ${fill('ink')}/>`)}` },
    ],
  },
  perfectExam: {
    plate: star(10, 0.86),
    colors: ['#1f8fff', '#5a3df5'],
    accent: '#58e6c8',
    confetti: ['check', 'spark'],
    parts: [
      { enter: 'rise', delay: 0.6, svg: at(0, 0, `<path d="M-36-50H24L38-36V50H-36Z" ${fill('white')}/><path d="M24-50V-36H38Z" fill="#a9b3e6"/><path d="M-24 14h30M-24 25h22M-24 36h26" ${line('#b5bde8', 4)}/>`, -6) },
      { enter: 'stamp', delay: 1, origin: [-4, -14], svg: at(-4, -8, '<text text-anchor="middle" font-size="31" font-weight="900" fill="#e5314f">100</text><path d="M-27 6H27" stroke="#e5314f" stroke-width="3.5" stroke-linecap="round"/>', -6) },
      { enter: 'draw', delay: 1.25, svg: `<path pathLength="1" d="M4 28L17 42 46 4" ${line('#26c281', 10)}/>` },
      { enter: 'write', delay: 1.05, svg: at(48, 0, `<path d="M0 0L-4-12V-52H12V-12Z" ${fill('gold')} transform="translate(-4 0)"/><path d="M-4-7L0 3 4-7Z" fill="#1b1838"/><rect x="-8" y="-62" width="16" height="12" rx="4" ${fill('pink')}/>`, 24) },
    ],
  },
  comeback: {
    plate: shapes.shield,
    colors: ['#2f3bd8', '#8a2be8'],
    accent: '#ffb13d',
    confetti: ['feather'],
    parts: [
      { enter: 'grow', loop: 'flicker', delay: 0.6, origin: [0, 62], svg: `<path d="M-34 60Q-48 34-30 20-28 32-20 34-22 10-4 2-6 22 6 28 12 18 10 8 30 18 24 36 32 34 34 24 46 44 32 60 0 76-34 60Z" ${fill('red')}/>` },
      { enter: 'unfoldLeft', loop: 'flap', delay: 0.95, origin: [-6, 6], svg: `<path d="M-4 16C-26 20-54 2-68-44-54-34-48-34-44-34-48-46-46-52-44-58-36-38-28-34-22-32-24-40-22-46-20-50-14-28-4-18-4-4Z" ${fill('gold')}/>` },
      { enter: 'unfoldRight', loop: 'flapBack', delay: 0.95, origin: [6, 6], svg: `<path transform="scale(-1 1)" d="M-4 16C-26 20-54 2-68-44-54-34-48-34-44-34-48-46-46-52-44-58-36-38-28-34-22-32-24-40-22-46-20-50-14-28-4-18-4-4Z" ${fill('gold')}/>` },
      { enter: 'rise', delay: 0.75, svg: `<path d="M0 58Q-10 40-14 18-16-6-8-18-14-34 0-40 14-34 8-18 16-6 14 18 10 40 0 58Z" ${fill('orange')}/><path d="M0-38Q-10-48-6-58-1-52 0-48 1-56 7-60 10-48 0-38Z" ${fill('red')}/><path d="M-4-24L0-14 4-24Z" fill="#fff07a"/><circle cx="-4.5" cy="-28" r="2.2" fill="#1b1838"/><circle cx="4.5" cy="-28" r="2.2" fill="#1b1838"/><path d="M-6 6L0 12 6 6M-6 18L0 24 6 18" ${line('#fff07a', 3)}/>` },
    ],
  },
  parallel: {
    plate: polygon(4, 45),
    colors: ['#1c7bf2', '#4a36e6'],
    accent: '#5ad7ff',
    confetti: ['cone'],
    parts: [
      { enter: 'slide', delay: 0.55, svg: `<rect x="-72" y="34" width="144" height="13" rx="4" ${fill('silver')}/><path d="M-46 35v11M-16 35v11M14 35v11M44 35v11" ${line('#7c89ad', 2)}/>` },
      { enter: 'slide', delay: 0.7, svg: at(-56, 14, `<g transform="scale(.86)">${carFromAbove('ink')}</g>`) },
      { enter: 'slideBack', delay: 0.7, svg: at(56, 14, `<g transform="scale(.86)">${carFromAbove('ink')}</g>`) },
      { enter: 'park', delay: 1, svg: at(0, 14, carFromAbove('gold')) },
      { enter: 'draw', delay: 1.7, svg: `<path pathLength="1" d="M42-32C16-32 22-8 0-8" ${line('#fff', 4)}/>` },
      { enter: 'pop', delay: 1.9, origin: [0, -44], svg: `<rect x="-17" y="-61" width="34" height="34" rx="9" ${fill('white')}/><text y="-34.5" text-anchor="middle" font-size="27" font-weight="900" fill="#2f55e8">E</text>` },
    ],
  },
  nightOwl: {
    plate: polygon(6),
    colors: ['#23206e', '#5a2bb8'],
    accent: '#6d8bff',
    confetti: ['moon', 'spark'],
    parts: [
      { enter: 'swing', delay: 0.6, origin: [0, 0], svg: `<path d="M20-62A58 58 0 1 0 58 24 50 50 0 0 1 20-62Z" ${fill('gold')}/>` },
      { enter: 'rise', delay: 0.85, svg: `<path d="M-24 40Q-36-4-26-36L-10-28H14L30-36Q40-4 28 40 2 56-24 40Z" ${fill('wood')}/><path d="M-13 42Q-20 16 2 10 24 16 17 42 2 50-13 42Z" ${fill('cream')}/><path d="M-6 22l4 4 4-4M4 22l4 4 4-4M-2 33l4 4 4-4" ${line('#c98a55', 2.5)}/><path d="M-10 49v5M-4 50v5M8 50v5M14 49v5" ${line('#ffc84a', 4)}/>` },
      { enter: 'blink', loop: 'wink', delay: 1.2, origin: [2, -9], svg: `<circle cx="-10" cy="-9" r="13" ${fill('white')}/><circle cx="14" cy="-9" r="13" ${fill('white')}/><circle cx="-9" cy="-9" r="7" fill="#1b1838"/><circle cx="13" cy="-9" r="7" fill="#1b1838"/><circle cx="-7" cy="-12" r="2.5" fill="#fff"/><circle cx="15" cy="-12" r="2.5" fill="#fff"/>` },
      { enter: 'pop', delay: 1, origin: [2, 0], svg: `<path d="M-3-3H7L2 8Z" ${fill('orange')}/>` },
      { enter: 'swing', loop: 'sway', delay: 1.35, origin: [36, 52], svg: at(36, 52, `<path d="M0 0V-62" ${goldLine(4)}/><g><rect y="-62" width="32" height="24" ${fill('white')}/>${checkers(0, -62, 8, 4, 3)}</g>`, 12) },
    ],
  },
  cleanRace: {
    plate: polygon(8, 22.5),
    colors: ['#f0364f', '#a3249c'],
    accent: '#ff9d4d',
    confetti: ['paper'],
    parts: [
      { enter: 'tearLeft', delay: 0.6, svg: at(-31, 14, `<path d="M-27-38H18L12-26 20-14 11-2 19 10 10 22 16 36H-27Z" ${fill('white')}/><rect x="-27" y="-38" width="43" height="13" fill="#8c95c9"/><path d="M-18-12H4M-18 0H2M-18 12H4" ${line('#b5bde8', 4)}/>`, -10) },
      { enter: 'tearRight', delay: 0.6, svg: at(31, 14, `<path d="M27-38H-18L-24-26-16-14-25-2-17 10-26 22-20 36H27Z" ${fill('white')}/><path d="M27-38H-18L-24-25H27Z" fill="#8c95c9"/><text x="2" y="14" text-anchor="middle" font-size="25" font-weight="900" fill="#e5314f">$0</text>`, 10) },
      { enter: 'grow', loop: 'sway', delay: 1.1, origin: [0, 64], svg: `<path d="M-14 64V-58" ${goldLine(6)}/><circle cx="-14" cy="-61" r="6" ${fill('gold')}/><path d="M-12-56Q8-66 24-56T54-56V-14Q38-4 24-14T-12-14Z" ${fill('white')}/><path d="M4-61Q14-61 24-56V-42Q14-48 4-47ZM39-52Q48-53 54-56V-42Q48-39 39-38ZM-12-42Q-4-46 4-47V-33Q-4-32-12-28ZM24-42Q32-38 39-38V-24Q32-24 24-28ZM4-33Q14-33 24-28V-14Q14-19 4-19ZM39-24Q48-25 54-28V-14Q48-10 39-9Z" fill="#1b1838"/>` },
    ],
  },
  shifts: {
    plate: star(7, 0.84),
    colors: ['#1d4fe0', '#6a2be0'],
    accent: '#ff5a6e',
    confetti: ['spark'],
    parts: [
      { enter: 'pop', loop: 'flashRed', delay: 1, origin: [0, -8], svg: '<path d="M-4-10L-84-42V10Z" fill="#ff5a6e" opacity=".5"/>' },
      { enter: 'pop', loop: 'flashBlue', delay: 1, origin: [0, -8], svg: '<path d="M4-10L84-42V10Z" fill="#6bd2ff" opacity=".5"/>' },
      { enter: 'drop', delay: 0.75, svg: `<path d="M-32 22V-12A32 34 0 0 1 32-12V22Z" ${fill('red')}/><path d="M0-46A32 34 0 0 1 32-12V22H0Z" ${fill('blue')}/><path d="M-20 8V-12A20 22 0 0 1-8-31" ${line('#ffd4d4', 5)}/>` },
      { enter: 'spin', loop: 'twirl', delay: 1.05, origin: [0, -4], svg: `<path d="M0-20L4-8 16-4 4 0 0 12-4 0-16-4-4-8Z" fill="#fffbd0"/>` },
      { enter: 'rise', delay: 0.6, svg: `<path d="M-46 20H46L54 58H-54Z" ${fill('gold')}/><rect x="-42" y="14" width="84" height="10" rx="5" ${fill('orange')}/>` },
      { enter: 'pop', delay: 1.2, origin: [-34, 41], svg: at(-34, 41, `<circle r="9" fill="#fff"/><path d="M0-6V6M-6 0H6" ${line('#e5314f', 4)}/>`) },
      { enter: 'pop', delay: 1.32, origin: [-11, 41], svg: at(-11, 41, '<circle r="9" fill="#e5314f"/><path d="M0-7Q7 0 4 5 0 8-4 5-6 1-3-2-1 0 0-7Z" fill="#fff07a"/>') },
      { enter: 'pop', delay: 1.44, origin: [12, 41], svg: at(12, 41, `<circle r="9" fill="#1f8f5f"/><path d="${star(5, 0.45)}" transform="scale(.085)" fill="#fff"/>`) },
      { enter: 'pop', delay: 1.56, origin: [35, 41], svg: at(35, 41, `<circle r="9" fill="#1b1838"/><g transform="translate(-6 -4) scale(.5)"><rect width="24" height="16" fill="#fff07a"/>${checkers(0, 0, 8, 3, 2)}</g>`) },
    ],
  },
  cleanRoute: {
    plate: star(9, 0.9),
    colors: ['#16a58a', '#2468e0'],
    accent: '#c8ff7a',
    confetti: ['spark', 'leaf'],
    parts: [
      { enter: 'rise', delay: 0.6, origin: [0, -30], svg: `<circle cy="-26" r="22" ${fill('gold')}/>` },
      { enter: 'grow', delay: 0.75, origin: [0, 62], svg: `<path d="M-62 10Q-34-22-6 0 24-28 62 6L48 46Q0 74-48 46Z" ${fill('green')}/>` },
      { enter: 'grow', delay: 0.95, origin: [0, 66], svg: `<path d="M-34 60C-30 34 20 34 12 16 8 6-6 6-2-6H6C6 2 30 4 34 18 40 40 12 40 16 64-10 72-34 60Z" ${fill('ink')}/>` },
      { enter: 'draw', delay: 1.3, svg: `<path pathLength="1" d="M-8 62C-4 38 28 36 23 18 20 8 2 6 2-4" ${line('#fff', 3)}/>` },
      { enter: 'swing', loop: 'sweep', delay: 1.2, origin: [44, -60], svg: at(44, -60, `<path d="M0 0V68" ${line('#d99a63', 6)}/><path d="M-9 62H9L20 100Q0 108-20 100Z" ${fill('gold')}/><rect x="-11" y="58" width="22" height="9" rx="3" ${fill('red')}/><path d="M-9 76L-12 98M0 76V100M9 76L12 98" ${line('#d97a2e', 2)}/>`, 20) },
    ],
  },
  seasons: {
    plate: shapes.clover,
    colors: ['#3f63f0', '#8a3de8'],
    accent: '#ffd45a',
    confetti: ['flower', 'leaf', 'flake'],
    parts: [
      { enter: 'grow', delay: 0.6, origin: [0, 70], svg: `<path d="M-8 0H8Q8 40 18 68H-18Q-8 40-8 0Z" ${fill('wood')}/><path d="M0 24L-22 4M0 18L22-2" ${line('#a8663f', 7)}/>` },
      { enter: 'pop', delay: 0.85, origin: [0, -10], svg: `<path d="M-2-12H-54Q-62-34-42-42-34-66-2-60Z" ${fill('pink')}/>${at(-32, -28, `<g fill="#fff" transform="scale(1.1)">${glyphs.flower}</g>`)}${at(-14, -46, `<g fill="#fff" transform="scale(.8)">${glyphs.flower}</g>`)}` },
      { enter: 'pop', delay: 1.1, origin: [0, -10], svg: `<path d="M2-12H54Q62-34 42-42 34-66 2-60Z" ${fill('green')}/><circle cx="18" cy="-26" r="5" fill="#ff5a6e"/><circle cx="38" cy="-30" r="5" fill="#ff5a6e"/><circle cx="20" cy="-46" r="5" fill="#ff5a6e"/>` },
      { enter: 'pop', delay: 1.35, origin: [0, -10], svg: `<path d="M2-8H54Q62 12 42 20 26 36 2 24Z" ${fill('orange')}/>${at(20, 8, `<g fill="#ffe27a">${glyphs.leaf}</g>`, 40)}${at(38, 4, `<g fill="#c93a3a">${glyphs.leaf}</g>`, -30)}` },
      { enter: 'pop', delay: 1.6, origin: [0, -10], svg: `<path d="M-2-8H-54Q-62 12-42 20-26 36-2 24Z" ${fill('white')}/>${at(-32, 4, `<g color="#5c9dff">${glyphs.flake}</g>`)}${at(-14, 12, `<g color="#5c9dff" transform="scale(.7)">${glyphs.flake}</g>`)}` },
    ],
  },
  rain: {
    plate: shapes.drop,
    colors: ['#2aa9f5', '#3a3fe0'],
    accent: '#a8f0ff',
    confetti: ['drop'],
    parts: [
      { enter: 'fade', loop: 'fall', delay: 1.1, svg: `<path d="M-52-60v12M-30-74v12M34-72v12M54-56v12" ${line('#c8f4ff', 4)}/>` },
      { enter: 'slide', loop: 'bob', delay: 0.6, svg: at(-4, 44, `<g transform="scale(1.9)">${carFromSide('red')}</g>`) },
      { enter: 'grow', delay: 0.9, origin: [4, 34], svg: `<path d="M4 34V-36" ${line('#dfe6ff', 5)}/>` },
      { enter: 'open', loop: 'sway', delay: 1.15, origin: [4, 10], svg: `<path d="M-54-2A58 54 0 0 1 62-2Q52-12 42-2 32-12 23-2 14-12 4-2-6-12-15-2-24-12-34-2-44-12-54-2Z" ${fill('gold')}/><path d="M4-55Q-15-34-15-2-6-12 4-2 14-12 23-2 23-34 4-55Z" ${fill('orange')}/><circle cx="4" cy="-57" r="4" fill="#fff07a"/>` },
      { enter: 'pop', delay: 1.6, origin: [0, 62], svg: `<path d="M-50 60Q-62 56-60 46M46 60Q58 56 56 46" ${line('#c8f4ff', 5)}/>` },
    ],
  },
  rush: {
    plate: star(16, 0.93),
    colors: ['#3b56f0', '#c22fa8'],
    accent: '#ffe05a',
    confetti: ['dash'],
    parts: [
      { enter: 'drop', loop: 'tremble', delay: 0.85, origin: [0, -14], svg: `${mirrored(`<path d="M-42-42A17 17 0 0 1-16-60Z" ${fill('orange')}/>`)}<path d="M0-54V-62M-8-64H8" ${goldLine(6)}/>` },
      { enter: 'spin', delay: 0.6, origin: [0, -10], svg: `<circle cy="-10" r="43" ${fill('gold')}/><circle cy="-10" r="34" ${fill('white')}/><path d="M0-10V-44A34 34 0 0 1 29-27Z" fill="#ff8a8a" opacity=".6"/>${ring(12, (turn) => `<path d="M0-30V-27" transform="translate(0 -10) rotate(${turn})" ${line('#48427c', 3)}/>`)}` },
      { enter: 'hourHand', delay: 0.9, origin: [0, -10], svg: `<path d="M0-10L12-24" ${line('#1b1838', 6)}/>` },
      { enter: 'minuteHand', delay: 0.9, origin: [0, -10], svg: `<path d="M0-10V-35" ${line('#e5314f', 4)}/><circle cy="-10" r="4.5" fill="#1b1838"/>` },
      { enter: 'slide', delay: 1.1, svg: `<rect x="-72" y="50" width="144" height="12" rx="6" ${fill('ink')}/>` },
      ...['blue', 'white', 'red', 'green'].map((paint, i) => ({ enter: 'slide', loop: 'queue', delay: 1.6 - i * 0.12, svg: at(-52 + i * 35, 48, `<g transform="scale(.98)">${carFromSide(paint)}</g>`) })),
    ],
  },
  reserve: {
    plate: polygon(3),
    colors: ['#e0304f', '#7a1f8a'],
    accent: '#fff07a',
    confetti: ['drop'],
    scale: 0.82,
    parts: [
      { enter: 'rise', delay: 0.6, svg: `<path d="M-62 38A62 62 0 0 1 62 38Q62 50 50 50H-50Q-62 50-62 38Z" ${fill('gold')}/><path d="M-50 36A50 50 0 0 1 50 36Q50 41 45 41H-45Q-50 41-50 36Z" ${fill('ink')}/>` },
      { enter: 'draw', delay: 0.95, svg: `<path pathLength="1" d="M-39 30A40 40 0 0 1 39 30" ${line('#8f87d8', 6)}/>` },
      { enter: 'fade', loop: 'flashRed', delay: 1.2, svg: `<path d="M-39 30A40 40 0 0 1-31 9" ${line('#ff4f5e', 8)}/>` },
      { enter: 'fade', delay: 1.1, svg: '<text x="-24" y="37" text-anchor="middle" font-size="13" font-weight="900" fill="#ff7a70">E</text><text x="24" y="37" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">F</text>' },
      { enter: 'emptyTank', loop: 'tremble', delay: 1.1, origin: [0, 33], svg: `<path d="M0 33L-31 17" ${line('#ff5a4f', 5)}/><circle cy="33" r="7" ${fill('orange')}/>` },
      { enter: 'lastDrop', delay: 1.6, svg: at(0, -44, `<path d="M0-26Q18-2 14 8A15 15 0 0 1-14 8Q-18-2 0-26Z" ${fill('gold')}/><path d="M-7 6A8 8 0 0 0 0 14" ${line('#fff', 3)}/>`) },
    ],
  },
  explorer: {
    plate: star(8, 0.76),
    colors: ['#0fa3a3', '#3b4be6'],
    accent: '#ffc24d',
    confetti: ['pin'],
    parts: [
      { enter: 'spread', delay: 0.6, svg: `<path d="M-66 8L-24-6V56L-66 68Z" ${fill('cream')}/><path d="M-24-6L22 8V68L-24 56Z" fill="#e9b877"/><path d="M22 8L66-6V54L22 68Z" ${fill('cream')}/><path d="M-58 44Q-40 24-24 34T22 48 58 24" fill="none" stroke="#e5314f" stroke-width="4" stroke-dasharray="7 6" stroke-linecap="round"/>` },
      { enter: 'rise', delay: 0.85, svg: `<path d="M-7-58A7 7 0 1 1 7-58" ${goldLine(5)}/><circle cy="-10" r="44" ${fill('gold')}/><circle cy="-10" r="35" ${fill('white')}/>${ring(8, (turn, i) => `<path d="M0-31V${i % 2 ? -28 : -25}" transform="translate(0 -10) rotate(${turn})" ${line('#48427c', 3)}/>`)}` },
      { enter: 'compass', loop: 'sway', delay: 1.05, origin: [0, -10], svg: `<g transform="rotate(35 0 -10)"><path d="M-8-10L0-38 8-10Z" ${fill('red')}/><path d="M-8-10L0 18 8-10Z" ${fill('ink')}/></g><circle cy="-10" r="4" fill="#fff07a"/>` },
      { enter: 'drop', delay: 1.6, svg: at(48, 14, `<path d="M0 18Q-15-2-13-12A13 13 0 0 1 13-12Q15-2 0 18Z" ${fill('red')}/><circle cy="-11" r="5" fill="#fff"/>`) },
    ],
  },
  topLevel: {
    plate: star(6, 0.84),
    colors: ['#5a3df5', '#9b3cf0'],
    accent: '#ff4f9a',
    confetti: ['spark'],
    parts: [
      { enter: 'spread', loop: 'bob', delay: 0.95, svg: mirrored(`<path d="M-28 14Q-60 22-82-14-70-8-64-10-76-22-76-34-60-18-50-20-56-30-54-40-38-20-26-14Z" ${fill('silver')}/>`) },
      { enter: 'spin', loop: 'steer', delay: 0.6, origin: [0, 14], svg: `<circle cy="14" r="37" ${goldLine(12)}/><circle cy="14" r="37" ${line('#fff6b0', 3)}/><path d="M0 14L-31 8M0 14L31 8M0 14V46" ${line('#f6a63c', 10)}/><circle cy="14" r="14" ${fill('orange')}/><path d="${star(5, 0.45)}" transform="translate(0 14) scale(.12)" fill="#fff"/>` },
      { enter: 'drop', delay: 1.25, svg: `<path d="M-28-28L-34-60-15-46 0-68 15-46 34-60 28-28Z" ${fill('gold')}/><rect x="-28" y="-32" width="56" height="8" rx="3" ${fill('orange')}/><circle cy="-42" r="5" ${fill('red')}/><circle cx="-34" cy="-61" r="4" ${fill('blue')}/><circle cy="-70" r="5" ${fill('pink')}/><circle cx="34" cy="-61" r="4" ${fill('blue')}/>` },
    ],
  },
  dogs: {
    plate: shapes.house,
    colors: ['#ff8a3d', '#d93a7a'],
    accent: '#ffe07a',
    confetti: ['bone', 'paw'],
    parts: [
      { enter: 'swing', loop: 'wag', delay: 1.1, origin: [32, 50], svg: `<path d="M32 52Q62 44 58 10" ${line('#b8713f', 13)}/><path d="M59 20L58 9" ${line('#fff3d6', 11)}/>` },
      { enter: 'rise', delay: 0.6, svg: `<path d="M-34 66Q-36 30 0 26 36 30 34 66Z" ${fill('wood')}/><path d="M-14 66Q-14 40 0 36 14 40 14 66Z" ${fill('cream')}/><path d="M-28 34Q0 48 28 34" ${line('#e5314f', 8)}/>` },
      { enter: 'flopLeft', loop: 'wagEar', delay: 1, origin: [-26, -34], svg: `<path d="M-20-40Q-50-46-54-12-52 10-40 8-28 2-26-18Z" ${fill('wood')}/>` },
      { enter: 'flopRight', loop: 'wagEar', delay: 1, origin: [26, -34], svg: `<path d="M20-40Q36-66 48-58 56-40 50-24 40-14 28-18Z" ${fill('wood')}/><path d="M50-24Q56-40 48-58 40-46 38-32Z" fill="#6f3d2c"/>` },
      { enter: 'rise', delay: 0.75, svg: `<path d="M-34-14Q-34-46 0-46 34-46 34-14 34 30 0 32-34 30-34-14Z" ${fill('wood')}/><path d="M2-46Q34-46 34-14 34 0 28 10 6 2 2-46Z" ${fill('cream')}/><path d="M-24 12Q-20-6 0-6 20-6 24 12 18 32 0 32-18 32-24 12Z" ${fill('white')}/><path d="M-8-1H8Q8 9 0 10-8 9-8-1ZM0 10V16M-11 15Q-5 21 0 16 5 21 11 15" fill="#1b1838" stroke="#1b1838" stroke-width="2.5" stroke-linejoin="round"/>` },
      { enter: 'grow', loop: 'pant', delay: 1.3, origin: [0, 19], svg: `<path d="M-6 19H6V30A6 6 0 0 1-6 30Z" ${fill('pink')}/>` },
      { enter: 'blink', loop: 'wink', delay: 1.15, origin: [0, -16], svg: '<circle cx="-15" cy="-16" r="6" fill="#1b1838"/><circle cx="15" cy="-16" r="6" fill="#1b1838"/><circle cx="-13" cy="-18" r="2" fill="#fff"/><circle cx="17" cy="-18" r="2" fill="#fff"/>' },
      { enter: 'drop', loop: 'sway', delay: 1.5, origin: [0, 42], svg: `<circle cy="51" r="10" ${fill('gold')}/>${at(0, 51, `<g fill="#b8602a" transform="scale(.75)">${glyphs.paw}</g>`)}` },
    ],
  },
  'murals-avenue': {
    plate: shapes.wall,
    colors: ['#c2453f', '#8a2b6e'],
    accent: '#ffb27a',
    confetti: ['splat'],
    parts: [
      { enter: 'grow', delay: 0.6, origin: [0, 66], svg: `<path d="M-44 66V-50H36V66Z" ${fill('silver')}/><path d="M-50-50H42V-42H-50Z" fill="#7c89ad"/>` },
      ...['pink', 'gold', 'green', 'blue'].map((paint, i) => ({ enter: 'spread', delay: 1 + i * 0.18, origin: [-36, 0], svg: `<path d="M-37 ${-34 + i * 21}H29V${-13 + i * 21}H-37Z" ${fill(paint)}/>` })),
      { enter: 'fade', delay: 1.8, svg: `${[-26, 0].map((x) => [-28, 14].map((y) => `<rect x="${x}" y="${y}" width="15" height="18" rx="2" fill="#1b1838"/><path d="M${x + 3} ${y + 14}L${x + 11} ${y + 4}" ${line('#fff07a', 2.5)}/>`).join('')).join('')}` },
      { enter: 'roll', delay: 0.95, svg: `<path d="M44 34H58V56H40V78" ${line('#dfe6ff', 5)}/><rect x="2" y="22" width="42" height="22" rx="8" ${fill('blue')}/><rect x="34" y="66" width="12" height="24" rx="5" ${fill('gold')}/>` },
    ],
  },
  'murals-leones': {
    plate: star(14, 0.85),
    colors: ['#7a35e8', '#e23f8f'],
    accent: '#5ae0ff',
    confetti: ['splat', 'paw'],
    parts: [
      { enter: 'spin', loop: 'steer', delay: 0.6, origin: [0, 2], svg: ring(12, (turn, i) => `<path d="M-13-24Q-19-50 0-64 19-50 13-24Z" transform="translate(0 2) rotate(${turn})" ${fill(['orange', 'red', 'gold', 'pink'][i % 4])}/>`) },
      { enter: 'pop', delay: 0.95, origin: [0, 2], svg: `${mirrored(`<circle cx="-26" cy="-24" r="11" ${fill('orange')}/><circle cx="-26" cy="-24" r="5" fill="#8a4f35"/>`)}<path d="M-34-4Q-32-34 0-34 32-34 34-4 32 38 0 40-32 38-34-4Z" ${fill('gold')}/>` },
      { enter: 'pop', delay: 1.15, origin: [0, 14], svg: `<ellipse cx="-10" cy="19" rx="13" ry="11" ${fill('cream')}/><ellipse cx="10" cy="19" rx="13" ry="11" ${fill('cream')}/><path d="M-9 4H9L0 14Z" fill="#8a2b4e" stroke="#8a2b4e" stroke-width="4" stroke-linejoin="round"/>` },
      { enter: 'roar', delay: 1.4, origin: [0, 26], svg: `<path d="M-9 26Q0 30 9 26 10 40 0 41-10 40-9 26Z" fill="#8a1f45"/><path d="M-5 36Q0 31 5 36 4 40 0 40-4 40-5 36Z" fill="#ff7a90"/>` },
      { enter: 'blink', loop: 'wink', delay: 1.2, origin: [0, -6], svg: `<circle cx="-14" cy="-6" r="5" fill="#1b1838"/><circle cx="14" cy="-6" r="5" fill="#1b1838"/><circle cx="-12.5" cy="-8" r="1.8" fill="#fff"/><circle cx="15.5" cy="-8" r="1.8" fill="#fff"/>` },
      { enter: 'draw', delay: 1.6, svg: `<path pathLength="1" d="M-30 4L-18 8" ${line('#3fc6ff', 5)}/><path pathLength="1" d="M30 4L18 8" ${line('#3fc6ff', 5)}/><path pathLength="1" d="M0-30V-16" ${line('#e5314f', 5)}/>` },
    ],
  },
  'murals-italia': {
    plate: star(11, 0.9),
    colors: ['#2f4be0', '#7a2fd6'],
    accent: '#7af0b0',
    confetti: ['splat', 'heart'],
    parts: [
      { enter: 'drop', delay: 1, svg: at(-16, -22, `<rect x="-4" y="-46" width="8" height="50" rx="4" ${fill('wood')}/><path d="M-8-44H8V-52Q4-64 0-68-4-64-8-52Z" ${fill('red')}/><rect x="-8" y="-46" width="16" height="9" ${fill('silver')}/>`, -16) },
      { enter: 'drop', delay: 1.15, svg: at(16, -22, `<rect x="-4" y="-42" width="8" height="46" rx="4" ${fill('wood')}/><path d="M-9-40H9V-54H-9Z" ${fill('green')}/><rect x="-9" y="-42" width="18" height="9" ${fill('silver')}/>`, 14) },
      { enter: 'rise', delay: 0.6, svg: `<path d="M-46-18L-38 58Q0 72 38 58L46-18Z" ${fill('gold')}/><ellipse cy="-18" rx="46" ry="12" ${fill('orange')}/><ellipse cy="-17" rx="38" ry="8" fill="#fff"/>` },
      { enter: 'grow', loop: 'drip', delay: 1.3, origin: [-26, -16], svg: `<path d="M-45-15Q-34-6-18-6V26A8 8 0 0 1-34 26V14A6 6 0 0 1-44 8Z" ${fill('green')}/>` },
      { enter: 'grow', loop: 'drip', delay: 1.45, origin: [0, -10], svg: `<path d="M-18-7H16V20A7 7 0 0 1 3 20V38A8 8 0 0 1-13 38V8Z" ${fill('white')}/>` },
      { enter: 'grow', loop: 'drip', delay: 1.6, origin: [28, -16], svg: `<path d="M16-7Q34-7 45-15L43 14A6 6 0 0 1 33 16V30A8 8 0 0 1 17 30Z" ${fill('red')}/>` },
    ],
  },
  'murals-bellavista': {
    plate: shapes.splat,
    colors: ['#ff3f8e', '#7a2fe8'],
    accent: '#ffe14d',
    confetti: ['splat', 'spark'],
    parts: [
      { enter: 'spray', delay: 1.35, origin: [-8, -46], svg: `<circle cx="-46" cy="-40" r="19" ${fill('blue')}/><circle cx="-62" cy="-22" r="12" ${fill('green')}/><circle cx="-60" cy="-56" r="12" ${fill('pink')}/><circle cx="-26" cy="-46" r="9" ${fill('gold')}/>` },
      { enter: 'shake', delay: 0.6, origin: [14, 14], svg: at(14, 12, `<rect x="-26" y="-32" width="52" height="86" rx="9" ${fill('silver')}/><path d="M-26-14H26V38H-26Z" ${fill('gold')}/><path d="M-26-32Q-26-48-10-48H10Q26-48 26-32Z" ${fill('ink')}/><rect x="-8" y="-62" width="16" height="16" rx="4" ${fill('red')}/><circle cx="-6" cy="-55" r="2.5" fill="#fff"/><path d="M-18-26V46" ${line('#ffffff99', 5)}/>`, 10) },
      { enter: 'draw', delay: 1.15, svg: at(14, 14, `<path pathLength="1" d="M-14 4L-7-9 0 5 7-9 14 4M-14 14H14" ${line('#d92f7a', 6)}/>`, 10) },
    ],
  },
  'murals-quiet': {
    plate: star(5, 0.86),
    colors: ['#1fa67a', '#2a63d8'],
    accent: '#ffe07a',
    confetti: ['flower', 'splat'],
    parts: [
      { enter: 'grow', delay: 0.6, origin: [0, 56], svg: `<path d="M-48-8H48V56H-48Z" ${fill('cream')}/>` },
      { enter: 'drop', delay: 0.85, svg: `<path d="M22-52H36V-22H22Z" ${fill('wood')}/><path d="M-60-6L0-54 60-6Q60 2 52 2H-52Q-60 2-60-6Z" ${fill('red')}/>` },
      { enter: 'draw', delay: 1.1, svg: `<path pathLength="1" d="M-24 54Q-30 36-22 26" ${line('#1fa67a', 5)}/><path pathLength="1" d="M-25 46Q-38 46-40 36M-26 42Q-14 42-12 34" ${line('#1fa67a', 4)}/>` },
      { enter: 'pop', loop: 'sway', delay: 1.4, origin: [-22, 22], svg: at(-22, 22, `<g transform="scale(1.7)" ${fill('pink')}>${glyphs.flower}</g><circle r="5" fill="#fff07a"/>`) },
      { enter: 'unfoldRight', delay: 1.25, origin: [10, 40], svg: `<path d="M10 20Q22 8 34 20V56H10Z" ${fill('blue')}/><circle cx="29" cy="39" r="2.5" fill="#fff07a"/>` },
      { enter: 'rise', delay: 1.5, svg: `<path d="M-60 56H60" ${goldLine(8)}/>` },
      { enter: 'pop', delay: 1.55, origin: [0, -22], svg: `<circle cy="-20" r="10" ${fill('gold')}/><path d="M0-30V-10M-10-20H10" ${line('#d97a2e', 2.5)}/>` },
    ],
  },
  murals: {
    plate: star(18, 0.9),
    colors: ['#3a35d8', '#c23ac8'],
    accent: '#ffd45a',
    confetti: ['splat', 'spark', 'flower'],
    parts: [
      { enter: 'stamp', delay: 0.6, origin: [0, 0], svg: `<rect x="-64" y="-46" width="128" height="94" rx="7" ${fill('gold')}/><rect x="-53" y="-35" width="106" height="72" ${fill('blue')}/>` },
      { enter: 'sunrise', delay: 1, svg: `<circle cx="-14" cy="-10" r="15" ${fill('gold')}/>` },
      { enter: 'grow', delay: 0.95, origin: [0, 37], svg: `<path d="M-53 37V14L-34-6-18 12 8-24 30 4 40-6 53 8V37Z" fill="#6b51d6"/><path d="M8-24L-3-9 4-11 9-5 14-12 19-10ZM-34-6L-42 3-35 1-29 5-26 3Z" fill="#fff"/>` },
      { enter: 'grow', delay: 1.2, origin: [0, 37], svg: `<path d="M-53 37V24Q-30 12-6 24T53 20V37Z" ${fill('green')}/>${[-40, -26, 26, 40].map((x, i) => `<path d="M${x} 30V${20 - (i % 2) * 5}" ${line(['#ff7ab8', '#fff07a', '#ff7a4f', '#ffb0dc'][i], 6)}/>`).join('')}` },
      { enter: 'slideBack', loop: 'drift', delay: 1.4, svg: `<path d="M30-34A13 13 0 0 1 48-50 16 16 0 0 1 74-44 11 11 0 0 1 74-24H36A7 7 0 0 1 30-34Z" ${fill('white')}/>` },
      { enter: 'swing', loop: 'sway', delay: 1.6, origin: [-50, 66], svg: at(-50, 66, `<rect x="-4" y="-44" width="8" height="46" rx="4" ${fill('wood')}/><rect x="-7" y="-50" width="14" height="10" ${fill('silver')}/><path d="M-7-50Q-9-64 0-74 9-64 7-50Z" ${fill('pink')}/>`, 18) },
    ],
  },
}
