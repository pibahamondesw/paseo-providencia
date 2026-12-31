import { glyphs, paints, sunburst, trophyArt } from './trophy-art.js'

const confettiColors = ['#ffd84a', '#ff5fa8', '#8f7bff', '#ff9a4a', '#fff3b0']
const sparkles = [[74, 82, 1.9], [322, 66, 2.5], [338, 282, 3.1], [66, 300, 3.7], [204, 34, 4.2]]
const goldenAngle = 2.39996

const plateOf = (id) => `trophy-plate-${id}`
const clipOf = (id) => `trophy-clip-${id}`
const accentOf = (id) => `trophy-accent-${id}`
const centered = (size, layer, content) =>
  `<svg class="${layer}" fill="black" viewBox="0 0 ${size} ${size}" aria-hidden="true"><g transform="translate(${size / 2} ${size / 2})">${content}</g></svg>`
const gradient = (id, [top, bottom]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`

export function trophyPaints() {
  const shared = Object.entries(paints).map(([name, colors]) => gradient(`trophy-${name}`, colors))
  const own = Object.entries(trophyArt).map(
    ([id, { plate, colors, accent }]) => `${gradient(plateOf(id), colors)}
      <linearGradient id="${accentOf(id)}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${accent}"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></linearGradient>
      <clipPath id="${clipOf(id)}"><path d="${plate}"/></clipPath>`,
  )
  return `<svg class="trophyPaints" width="0" height="0" aria-hidden="true"><defs>
    <linearGradient id="trophy-backing" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff08a"/><stop offset=".5" stop-color="#f6a63c"/><stop offset="1" stop-color="#d9408f"/></linearGradient>
    <radialGradient id="trophy-ray" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="186"><stop offset=".48" stop-color="#ffe9a0" stop-opacity="0"/><stop offset=".66" stop-color="#ffe9a0" stop-opacity=".42"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>
    ${shared.join('')}${own.join('')}</defs></svg>`
}

function plateLayer(id, { plate }) {
  const rounded = (paint) => `fill="url(#${paint})" stroke="url(#${paint})" stroke-width="7" stroke-linejoin="round"`
  return centered(200, 'medalPlate', `
    <g class="backing"><path d="${sunburst}" transform="rotate(20) scale(1.07)" ${rounded('trophy-backing')}/></g>
    <g class="plate"><path d="${plate}" ${rounded(plateOf(id))}/></g>
    <g class="beams" clip-path="url(#${clipOf(id)})">
      <path d="M-12 10L-34-95H34L12 10Z" fill="url(#${accentOf(id)})"/>
      <path d="M-16 10L-78-95H-46ZM16 10L78-95H46Z" fill="url(#${accentOf(id)})" opacity=".45"/>
    </g>
    <path class="neon" pathLength="1" d="${plate}" transform="scale(.87)"/>`)
}

function partLayer({ enter, loop, delay, origin = [0, 0], svg }) {
  const motions = [`trophy-${enter} .75s ${delay}s both`]
  if (loop) motions.push(`trophy-${loop} var(--${loop}, 1.6s) ${delay + 0.75}s infinite`)
  return `<g class="part ${enter}" style="--motion:${motions.join(',')};transform-origin:${origin[0]}px ${origin[1]}px">${svg}</g>`
}

function objectLayer({ parts, scale = 1 }) {
  return centered(200, 'medalObject', `<g transform="scale(${scale})">${parts.map(partLayer).join('')}</g>`)
}

function confettiLayer({ confetti }) {
  const pieces = Array.from({ length: 48 }, (_, i) => {
    const angle = i * goldenAngle
    const reach = 118 + ((i * 37) % 70)
    const glyph = i % 2 ? confetti[((i - 1) / 2) % confetti.length] : 'dash'
    const color = confettiColors[i % confettiColors.length]
    return `<g class="piece" style="--x:${(Math.cos(angle) * reach).toFixed(1)}px;--y:${(Math.sin(angle) * reach).toFixed(1)}px;--turn:${(i * 83) % 540}deg;--wait:${(1.05 + (i % 6) * 0.04).toFixed(2)}s" fill="${color}" color="${color}">${glyphs[glyph]}</g>`
  })
  return centered(400, 'confetti', pieces.join(''))
}

function auraLayer() {
  const rays = Array.from({ length: 14 }, (_, i) => `<path d="M-3-96L${i % 2 ? '-6-168H6' : '-10-186H10'}L3-96Z" transform="rotate(${(360 / 14) * i})"/>`)
  return centered(400, 'aura', `<g class="rays" fill="url(#trophy-ray)">${rays.join('')}</g><circle class="ring" r="180"/><circle class="ring late" r="160"/>`)
}

function sparkleLayer() {
  const lights = sparkles.map(([x, y, wait]) => `<g transform="translate(${x - 200} ${y - 200})"><g class="sparkle" style="--wait:${wait}s">${glyphs.spark}</g></g>`)
  return centered(400, 'sparkles', lights.join(''))
}

const gleamLayer = (id) =>
  centered(200, 'gleam', `<g clip-path="url(#${clipOf(id)})"><path d="M-14-110H14L-26 110H-54ZM24-110H32L-8 110H-16Z"/></g>`)

export const medal = (id) => `<div class="medal">${plateLayer(id, trophyArt[id])}${objectLayer(trophyArt[id])}</div>`

export const celebration = (id) => `<div class="celebration">
  ${auraLayer()}${confettiLayer(trophyArt[id])}
  <div class="medal">${plateLayer(id, trophyArt[id])}${objectLayer(trophyArt[id])}${gleamLayer(id)}</div>
  ${sparkleLayer()}</div>`
