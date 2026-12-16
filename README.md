# Paseo Providencia

Simulador de conducción en 3D para navegador. Recorre Providencia, Santiago de Chile, en un Volkswagen Escarabajo. Puedes conducir libremente, completar encargos, llevar pasajeros y participar en carreras nocturnas.

Las calles, el relieve y las reglas del juego son aproximaciones para practicar. Usa un navegador de escritorio con WebGL 2 y teclado.

## Controles

| Tecla | Acción |
| --- | --- |
| WASD o flechas | Acelerar, retroceder y girar |
| Espacio | Frenar |
| Shift | Aumentar la potencia de aceleración o frenado |
| Q / E / X | Señalizar a la izquierda, a la derecha o encender las luces de emergencia |
| C o 1 / 2 / 3 | Cambiar entre seguimiento, conductor y vista aérea |
| Mantener V | Mirar hacia atrás |
| M / F / Esc | Abrir el mapa, alternar el sonido o pausar |
| T / L / N | Elegir turno, modo libre o carrera nocturna |
| R | Reubicar el auto |

## Desarrollo

Usa Node.js 24 y npm. Instala las dependencias e inicia el servidor de Vite.

```sh
npm ci
npm run dev
```

Para generar el sitio estático en `dist/` y probarlo localmente, ejecuta `npm run build` y luego `npm run preview`.

## Licencias y datos

El [código original usa la licencia MIT](LICENSE). Los datos y las dependencias conservan sus propias licencias.

- [Calles](public/providencia.json) y [entorno](public/detalle.json) de [© colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Extracto vial vía [BBBike](https://extract.bbbike.org/).
- El entorno contiene datos modificados de Copernicus Sentinel-2, 2026.
- [Elevaciones](src/elevation.json) derivadas de [Terrain Tiles de Tilezen](https://registry.opendata.aws/terrain-tiles/).
- [Licencias de Three.js y DM Sans](public/credits.txt).
