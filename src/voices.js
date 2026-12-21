const casts = {
  child: { names: { female: ['Sandy', 'Flo'], male: ['Flo', 'Sandy'] }, pitch: 1.45, rate: 1.2 },
  teen: { names: { female: ['Flo', 'Paulina', 'Sandy'], male: ['Eddy', 'Reed'] }, pitch: 1.2, rate: 1.3 },
  adult: { names: { female: ['Paulina', 'Shelley', 'Mónica', 'Sandy'], male: ['Reed', 'Eddy', 'Rocko'] }, pitch: 1, rate: 1.2 },
  mature: { names: { female: ['Shelley', 'Mónica', 'Paulina'], male: ['Rocko', 'Reed'] }, pitch: 0.88, rate: 1.1 },
  senior: { names: { female: ['Grandma', 'Shelley'], male: ['Grandpa', 'Rocko'] }, pitch: 0.85, rate: 0.92 },
}
const womanly = /sandy|flo\b|paulina|m[oó]nica|shelley|grandma|helena|sabina|laura|elvira|dalia|catalina|female|mujer/i
const manly = /eddy|reed|rocko|grandpa|jorge|juan|diego|carlos|pablo|raul|raúl|alvaro|álvaro|lorenzo|\bmale|hombre/i
const latin = /es[-_](cl|mx|us|419|ar|co)/i

const vary = (seed, n) => {
  const value = Math.sin(seed * 12.9898 + n * 37.719) * 43758.5453
  return value - Math.floor(value)
}

export function voiceFor({ age, female, seed = 0 }, installed) {
  const cast = casts[age] ?? casts.adult
  const spanish = installed
    .filter((voice) => /^es/i.test(voice.lang))
    .sort((a, b) => Number(latin.test(b.lang)) - Number(latin.test(a.lang)))
  const named = cast.names[female ? 'female' : 'male']
    .map((name) => spanish.find((voice) => voice.name.startsWith(name)))
    .filter(Boolean)
  const matching = spanish.filter((voice) => (female ? womanly : manly).test(voice.name))
  const candidates = named.length ? named : matching.length ? matching : spanish.slice(0, 1)
  const voice = candidates[Math.floor(vary(seed, 1) * candidates.length)] ?? null
  const ownRegister = voice && (female ? womanly : manly).test(voice.name)
  const register = ownRegister ? 1 : female ? 1.2 : 0.68
  return {
    voice,
    pitch: Math.min(2, Math.max(0.3, cast.pitch * register * (0.9 + 0.2 * vary(seed, 2)))),
    rate: cast.rate * (0.92 + 0.16 * vary(seed, 3)),
  }
}
