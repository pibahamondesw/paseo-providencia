const restaurant = 0,
  cafe = 1,
  shop = 5

export const plantKitchens = [
  { name: 'Tofu Chang', at: [84, -712], kind: restaurant, back: 0xb3262b, ink: 0xfff3d6 },
  { name: 'Verde Sazón', at: [-649, 2128], kind: restaurant, back: 0x2f6b3a, ink: 0xf6f1dc },
  { name: 'El Huerto', at: [-231, -462], kind: restaurant, back: 0x3d5a34, ink: 0xf3e3b4 },
  { name: 'El Árbol', at: [-1196, 510], kind: restaurant, back: 0x4a3524, ink: 0xbfd98a },
  { name: 'Sapiens', at: [-1386, 2069], kind: restaurant, back: 0x23272a, ink: 0x9fd36b },
  { name: 'Runaway Sushi Vegan', at: [-1418, 1417], kind: restaurant, back: 0x1d1d22, ink: 0xf08aa5 },
  { name: 'Arvoledo', at: [-1324, 2085], kind: restaurant, back: 0xefe9da, ink: 0x3e6b45 },
  { name: 'Rawdical Kitchen', at: [-599, 2031], kind: restaurant, back: 0x5c8f3d, ink: 0xffffff },
  { name: 'Hocha', at: [-823, 236], kind: restaurant, back: 0x256d62, ink: 0xffe9b8 },
  { name: "Pandia's Kitchen", at: [253, -931], kind: restaurant, back: 0x5a3a6b, ink: 0xf5ecd8 },
  { name: 'Katako Veg', at: [-1814, 1590], kind: restaurant, back: 0x2b2b2b, ink: 0x8fce5a },
  { name: 'Rocoto Cusqueño', at: [-1688, 2211], kind: restaurant, back: 0xa8321f, ink: 0xffe08a },
  { name: 'La Casa de la Gata Horacia', at: [-1200, 1448], kind: cafe, back: 0xd9a3b4, ink: 0x3a2430 },
  { name: 'Vegan Meat', at: [-1333, 1427], kind: shop, back: 0x1f5b34, ink: 0xffffff },
]

const plain = (name) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export const plantKitchenOf = (name) => plantKitchens.find((kitchen) => kitchen.name === name)

const isListed = ([x, z, name]) =>
  plantKitchens.some(
    (kitchen) => Math.hypot(kitchen.at[0] - x, kitchen.at[1] - z) < 40 && plain(name).startsWith(plain(kitchen.name)),
  )

export const withPlantKitchens = (shops) => [
  ...shops.filter((entry) => !isListed(entry)),
  ...plantKitchens.map(({ name, at, kind }) => [...at, name, kind]),
]
