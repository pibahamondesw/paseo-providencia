export const circuits = {
  avenue: { name: 'Muros de la avenida', where: 'Román Díaz, Eliodoro Yáñez, Manuel Montt, Obispo Pérez de Espinoza y Triana' },
  leones: { name: 'Muros de Los Leones', where: 'Suecia, General Holley, Nueva Providencia y Doctor Luis Middleton' },
  italia: { name: 'Muros de Barrio Italia', where: 'Clemente Fabres, Marín, Av. Italia y Condell' },
  bellavista: { name: 'Muros de Bellavista', where: 'Pío Nono, Dardignac y Fernando Márquez de la Plata' },
  quiet: { name: 'Muros de barrio', where: 'Juan de Dios Vial y José Manuel Infante' },
}

export const murals = [
  { id: 'horizonte', title: 'Horizonte', artist: 'Rodrigo Estoy', circuit: 'avenue', wall: [-1127.1, 431.6], out: [0.64, 0.77], width: 19.6, height: 36, bottom: 5 },
  { id: 'travesia', title: 'La Travesía', artist: 'Alme Yutronic', circuit: 'avenue', wall: [-1382.2, 638.1], out: [0.68, -0.73], shift: -22, width: 5.8, height: 21.4, bottom: 3.7 },
  { id: 'portal', title: 'Portal', artist: 'Paula Garrido', circuit: 'avenue', wall: [-950.8, 177.9], out: [0.47, 0.88], shift: 10, width: 3.6, height: 14.8, bottom: 3.7 },
  { id: 'migrar', title: 'Migrar', artist: 'Anis', circuit: 'avenue', wall: [-1856.3, 986.4], out: [-0.93, 0.36], shift: 1.6, width: 6.4, height: 17.8, bottom: 0.5 },
  { id: 'dama', title: 'La Dama de Rojo', artist: 'Javier Barriga', circuit: 'avenue', wall: [-1374.7, 723.3], out: [0.85, -0.52], shift: 22, width: 7.1, height: 5.7, bottom: 3.7 },
  { id: 'marcela', title: 'Marcela', artist: 'Cristian Leiva', circuit: 'leones', wall: [201.25, -631.35], out: [0.666, 0.746], width: 3.7, height: 4.3, bottom: 0.1, photographed: true },
  { id: 'guarida', title: 'Guarida', artist: 'Alejandro «Mono» González', circuit: 'leones', wall: [61.1, -751.5], out: [-0.5, -0.86], width: 13.6, height: 7.2, bottom: 0.4 },
  { id: 'sisterlandRed', title: 'Sisterland rojo', artist: 'Anis', circuit: 'leones', wall: [80.7, -732.9], out: [0.84, -0.54], width: 8.6, height: 8.2, bottom: 3.8 },
  { id: 'sisterlandGreen', title: 'Sisterland verde', artist: 'Maida K', circuit: 'leones', wall: [-403.6, -130.7], out: [-0.33, -0.94], width: 9.2, height: 14.4, bottom: 0.7 },
  { id: 'sisterlandPink', title: 'Sisterland rosado', artist: 'Coni Lars', circuit: 'leones', wall: [-403.8, -18.3], out: [0.25, -0.97], width: 12.4, height: 19.4, bottom: 0.8 },
  { id: 'flores', title: 'Flores de Barrio', artist: 'Alme Yutronic', circuit: 'italia', wall: [-1087.4, 1768.9], out: [-0.73, -0.68], width: 17, height: 2.05, bottom: 0.3, freestanding: true },
  { id: 'kalimera', title: 'Kalimera Libros', artist: 'Faya', circuit: 'italia', wall: [-1798.7, 1945.3], out: [0.28, 0.96], width: 13.4, height: 5.9, bottom: 0.15 },
  { id: 'kabe', title: 'Kabe Café', circuit: 'italia', wall: [-1525.5, 1578.8], out: [-0.95, 0.3], width: 8.3, height: 5.8, bottom: 0.15 },
  { id: 'kantu', title: 'Kantu Food', artist: 'Seco Sánchez', circuit: 'italia', wall: [-1514.8, 1734.1], out: [0.97, -0.24], width: 10, height: 5.8, bottom: 0.15 },
  { id: 'italiaNeighbour', title: 'Circuito Arte Italia, Av. Italia norte', artist: 'Giova', circuit: 'italia', wall: [-1368.5, 2254.6], out: [-0.98, 0.18], width: 8.4, height: 5.8, bottom: 0.15 },
  { id: 'italiaStatue', title: 'Circuito Arte Italia, Av. Italia sur', circuit: 'italia', wall: [-1364, 2273.8], out: [-0.98, 0.17], width: 8.3, height: 5.8, bottom: 0.15 },
  { id: 'condellShapes', title: 'Circuito Arte Italia, Condell norte', circuit: 'italia', wall: [-1476, 2257.3], out: [0.99, -0.17], width: 9, height: 5.8, bottom: 0.15 },
  { id: 'condellBike', title: 'Circuito Arte Italia, Condell sur', circuit: 'italia', wall: [-1468, 2289.3], out: [0.94, -0.34], width: 9.2, height: 5.8, bottom: 0.15 },
  { id: 'dardignac', title: 'Mural de Dardignac con Pío Nono', artist: 'Francisco Maturana', circuit: 'bellavista', wall: [-2402.2, 778.6], out: [0.99, -0.14], shift: -54, width: 12.1, height: 17, bottom: 3.4 },
  { id: 'pioNono', title: 'Graffiti histórico de Pío Nono 200', artist: 'Saile, Grin, Fisek y Jaker', circuit: 'bellavista', wall: [-2432.8, 548.2], out: [0.99, -0.16], width: 22, height: 5.2, bottom: 0.2 },
  { id: 'chascona', title: 'Mural del acceso a La Chascona', artist: 'Piero Maturana', circuit: 'bellavista', wall: [-2288.1, 460.1], out: [-0.33, 0.94], width: 13.4, height: 5.8, bottom: 0.15 },
  { id: 'leproso', title: 'El Abrazo al Leproso', artist: 'Francisca Claro', circuit: 'quiet', wall: [1348, 14.9], out: [0.96, -0.29], width: 11.4, height: 6.4, bottom: 0.9 },
  { id: 'sanar', title: 'El Arte de Sanar', artist: 'María Paz Lama', circuit: 'quiet', wall: [-1107, 1302.5], out: [-0.25, -0.97], width: 11.2, height: 7, bottom: 0.3 },
].map(({ shift = 0, out: [ox, oz], ...mural }) => {
  const reach = Math.hypot(ox, oz)
  const [nx, nz] = [ox / reach, oz / reach]
  return { ...mural, nx, nz, x: mural.wall[0] - nz * shift, z: mural.wall[1] + nx * shift }
})

export const captionOf = ({ title, artist }) => (artist ? `«${title}», de ${artist}` : `«${title}»`)

const samePlace = (mural, wall) => Math.hypot(mural.wall[0] - wall.x, mural.wall[1] - wall.z) < 0.6

export const muralOn = (wall) => murals.find((mural) => !mural.freestanding && !mural.photographed && samePlace(mural, wall))

export const paintsGroundFloor = (mural) => mural.bottom < 3

export const freestandingMurals = murals.filter((mural) => mural.freestanding)

export function muralEnds({ x, z, nx, nz, width }, margin = 0) {
  const half = width / 2 + margin
  return [
    [x - nz * half, z + nx * half],
    [x + nz * half, z - nx * half],
  ]
}
