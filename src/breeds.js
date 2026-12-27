const white = 0xf2ebdd, cream = 0xe9d3a8, black = 0x232124, charcoal = 0x3a3a3f, grey = 0x85888d, silver = 0xb4b5b5,
  tan = 0xc7894a, gold = 0xd39d58, red = 0xa9562d, brown = 0x563126, chocolate = 0x452a20, fawn = 0xcfa06c, sand = 0xd9bd8e

const breed = (name, size, height, length, fur, traits = {}) => ({
  name, size, height, length, fur, ears: fur, muzzle: fur, ear: 'drop', tail: 'down', girth: 1, bone: 1, snout: 1, skull: 1, coat: 'smooth', ...traits,
})

export const breeds = [
  breed('Labrador dorado', 1.06, 0.4, 0.62, cream, { ears: gold, muzzle: 0xf0dcb6, girth: 1.12, bone: 1.15 }),
  breed('Labrador negro', 1.06, 0.4, 0.62, black, { muzzle: charcoal, girth: 1.12, bone: 1.15 }),
  breed('Labrador chocolate', 1.05, 0.4, 0.62, chocolate, { muzzle: brown, girth: 1.1, bone: 1.15 }),
  breed('Golden retriever', 1.07, 0.4, 0.64, gold, { ears: 0xb87f42, muzzle: cream, bib: 0xe5bd80, coat: 'feathered', girth: 1.12, tail: 'plume' }),
  breed('Pastor alemán', 1.15, 0.44, 0.66, tan, { ears: black, muzzle: black, saddle: black, ear: 'up', tail: 'plume', coat: 'dense', snout: 1.15 }),
  breed('Border collie', 0.94, 0.4, 0.61, black, { muzzle: white, bib: white, blaze: white, ear: 'tipped', tail: 'plume', coat: 'feathered' }),
  breed('Beagle', 0.76, 0.35, 0.6, tan, { ears: 0x91502c, muzzle: white, bib: white, blaze: white, saddle: black, ear: 'long', tail: 'sabre', tip: white }),
  breed('Jack russell', 0.61, 0.35, 0.57, white, { ears: red, patch: red, ear: 'fold', tail: 'sabre' }),
  breed('Salchicha', 0.68, 0.23, 0.78, brown, { muzzle: tan, ear: 'long', snout: 1.3, tail: 'sabre', socks: tan }),
  breed('Salchicha negro fuego', 0.66, 0.23, 0.77, black, { muzzle: tan, ear: 'long', snout: 1.3, tail: 'sabre', socks: tan }),
  breed('Poodle blanco', 0.62, 0.4, 0.5, white, { coat: 'curly', ear: 'puffy', tail: 'pompom', girth: 0.95, snout: 1.1 }),
  breed('Poodle gris', 0.68, 0.41, 0.5, grey, { coat: 'curly', ear: 'puffy', tail: 'pompom', girth: 0.95, snout: 1.1 }),
  breed('Poodle apricot', 0.58, 0.39, 0.5, 0xcf9a63, { coat: 'curly', ear: 'puffy', tail: 'pompom', girth: 0.95, snout: 1.05 }),
  breed('Schnauzer', 0.72, 0.4, 0.54, 0x6d6f73, { muzzle: silver, brows: silver, beard: silver, socks: silver, ear: 'fold', tail: 'docked', coat: 'wiry' }),
  breed('Yorkshire', 0.46, 0.33, 0.56, 0x5c5f69, { ears: tan, muzzle: tan, face: tan, socks: tan, ear: 'up', tail: 'sabre', coat: 'long', snout: 0.8 }),
  breed('Maltés', 0.48, 0.32, 0.56, 0xf6f2ea, { ear: 'puffy', tail: 'curl', coat: 'long', snout: 0.7 }),
  breed('Shih tzu', 0.53, 0.3, 0.6, white, { ears: 0x9b6a42, saddle: 0xa97b50, ear: 'puffy', tail: 'curl', coat: 'long', snout: 0.42 }),
  breed('Pomerania', 0.46, 0.33, 0.52, 0xd98f45, { muzzle: 0xeab878, bib: 0xf0c48b, ear: 'up', tail: 'curl', coat: 'fluffy', snout: 0.75 }),
  breed('Chihuahua', 0.44, 0.38, 0.52, fawn, { muzzle: cream, ear: 'bat', tail: 'sabre', girth: 0.85, bone: 0.75, snout: 0.75, skull: 1.12 }),
  breed('Pug', 0.58, 0.32, 0.58, sand, { ears: black, muzzle: black, ear: 'fold', tail: 'curl', girth: 1.32, bone: 1.05, snout: 0.35, skull: 1.12 }),
  breed('Bulldog francés', 0.62, 0.32, 0.56, 0x4b4644, { muzzle: 0x353236, bib: white, ear: 'bat', tail: 'docked', girth: 1.4, bone: 1.25, snout: 0.36, skull: 1.18 }),
  breed('Bulldog inglés', 0.78, 0.29, 0.6, white, { ears: red, saddle: 0xb87347, ear: 'fold', tail: 'docked', girth: 1.6, bone: 1.45, snout: 0.42, skull: 1.25 }),
  breed('Bóxer', 1.08, 0.44, 0.58, 0xb8743c, { muzzle: black, bib: white, socks: white, ear: 'fold', tail: 'docked', girth: 1.12, snout: 0.62, skull: 1.05 }),
  breed('Rottweiler', 1.16, 0.41, 0.63, black, { muzzle: tan, brows: tan, socks: tan, tail: 'sabre', girth: 1.32, bone: 1.35, snout: 0.88, skull: 1.15 }),
  breed('Dóberman', 1.2, 0.47, 0.58, black, { muzzle: tan, brows: tan, socks: tan, ear: 'up', tail: 'docked', girth: 0.96, snout: 1.25 }),
  breed('Husky siberiano', 1.03, 0.42, 0.61, 0x6b7078, { muzzle: white, face: white, bib: white, socks: white, ear: 'up', tail: 'curl', coat: 'dense', eyes: 0x9ccbe6 }),
  breed('Akita', 1.15, 0.43, 0.6, 0xc98a4e, { muzzle: white, bib: white, socks: white, ear: 'up', tail: 'curl', coat: 'dense', girth: 1.2, bone: 1.25 }),
  breed('Shar pei', 0.92, 0.38, 0.57, sand, { muzzle: 0x9d8160, ear: 'fold', tail: 'curl', girth: 1.24, snout: 0.75, skull: 1.18, wrinkles: true }),
  breed('Cocker', 0.75, 0.34, 0.59, 0xb8763e, { ears: 0x9a5c2f, ear: 'long', tail: 'docked', coat: 'feathered', girth: 1.05 }),
  breed('Westie', 0.6, 0.32, 0.56, 0xf5f2ea, { ear: 'up', tail: 'sabre', coat: 'wiry', beard: 0xf5f2ea, snout: 0.8 }),
  breed('Corgi', 0.72, 0.25, 0.68, 0xc98242, { muzzle: white, bib: white, socks: white, blaze: white, ear: 'bat', tail: 'docked', coat: 'dense', girth: 1.18 }),
  breed('Galgo', 1.12, 0.51, 0.62, 0x9a8f86, { muzzle: 0x857a72, bib: white, ear: 'rose', tail: 'low', girth: 0.78, bone: 0.8, snout: 1.4, skull: 0.85 }),
  breed('Dálmata', 1.08, 0.45, 0.6, 0xf4f1ea, { ears: black, tail: 'sabre', spots: black, girth: 0.98 }),
  breed('Pitbull', 0.98, 0.39, 0.59, 0x7a8089, { bib: white, ear: 'rose', tail: 'sabre', girth: 1.26, bone: 1.25, snout: 0.78, skull: 1.18 }),
  breed('Fox terrier chileno', 0.68, 0.39, 0.52, white, { ears: black, face: black, muzzle: tan, saddle: black, ear: 'fold', tail: 'docked', girth: 0.88, bone: 0.85 }),
  breed('San bernardo', 1.34, 0.42, 0.65, white, { ears: 0x6e3a22, saddle: red, patch: 0x7a4226, coat: 'feathered', girth: 1.34, bone: 1.4, snout: 0.85, skull: 1.18, tail: 'plume' }),
  breed('Weimaraner', 1.14, 0.46, 0.6, 0x938a84, { muzzle: 0x857b75, ear: 'long', tail: 'docked', girth: 0.96 }),
  breed('Quiltro canela', 0.92, 0.42, 0.59, red, { muzzle: sand, bib: cream, ear: 'tipped', tail: 'curl' }),
  breed('Quiltro negro', 0.96, 0.41, 0.6, black, { muzzle: grey, bib: white, socks: white, ear: 'fold', tail: 'sabre', tip: white }),
  breed('Quiltro atigrado', 0.98, 0.41, 0.61, 0x6d4f36, { muzzle: black, bib: white, brindle: 0x33251c, ear: 'tipped', tail: 'sabre' }),
  breed('Quiltro lanudo', 0.86, 0.36, 0.6, 0xa79a86, { muzzle: silver, beard: 0xc9bfad, ear: 'puffy', tail: 'plume', coat: 'long' }),
  breed('Quiltro manchado', 0.84, 0.39, 0.59, white, { ears: brown, patch: brown, saddle: brown, ear: 'fold', tail: 'curl' }),
]

const fraction = (value) => value - Math.floor(value)
export const breedOf = (seed) => breeds[Math.floor(fraction(Math.abs(seed) * 0.61803 + 0.137) * breeds.length)]
