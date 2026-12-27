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
| H | Mantener para tocar la bocina. En turnos de emergencia enciende la sirena |
| C o 1 / 2 / 3 | Cambiar entre seguimiento, conductor y vista aérea |
| Mantener V | Mirar hacia atrás |
| I | Activar o silenciar indicaciones de la ruta del juego, con voz si el navegador la admite |
| J | Iniciar o abandonar el examen de conducción |
| P / B | Buscar estacionamiento en paralelo o una bencinera. Repetir para cancelar |
| K / U | Mantener para lavar el parabrisas o desempañar |
| Y | Cambiar de radio o apagarla |
| M / F / Esc | Abrir el mapa, alternar el sonido o pausar |
| T / L / N | Elegir turno, modo libre o carrera nocturna |
| R | Reubicar el auto |

En pantallas táctiles aparecen botones para girar, acelerar, frenar, tocar la bocina, señalizar y cambiar la cámara.

El menú de pausa se divide en secciones con un panel lateral. Desde ahí puedes cambiar de perfil o crear uno nuevo. Cada perfil guarda su propio avance, récords y logros. Los logros piden metas concretas por modo de juego, como escuchar cada radio del juego dos minutos, aprobar el examen tras reprobarlo, completar un servicio en cada turno o conducir 5 km seguidos sin infracciones.

Desde la pausa puedes elegir estación del año, radio y pintura gratuita. La estación automática cambia cada tres días del juego. Las voces usan la síntesis de voz del navegador cuando está disponible.

En práctica y modo libre puedes desviarte del encargo para estacionar entre dos autos o cargar bencina. Para estacionar, detente en la zona marcada durante 1,5 segundos. Para cargar, entra a la bencinera por el rebaje de la vereda y detente junto a un surtidor, donde te atiende el bombero. Si te vas antes, queda lo que alcanzó a cargar. Si te quedas sin bencina, R entrega una reserva.

En el examen debes seguir las indicaciones y estacionar en paralelo. Partes con 100 puntos y apruebas con 80. Se descuentan las infracciones de práctica divididas por 100, 30 puntos por reubicación y 3 por cada maniobra de estacionamiento después de la cuarta. Al salir recuperas el auto y los puntos de práctica.

## Desarrollo

Usa Node.js 24 y npm. Instala las dependencias e inicia el servidor de Vite.

```sh
npm ci
npm run dev
```

Para generar el sitio estático en `dist/` y probarlo localmente, ejecuta `npm run build` y luego `npm run preview`.

Para regenerar los datos del mapa, revisa [tools/data](tools/data/README.md).

## Licencias y datos

El [código original usa la licencia MIT](LICENSE). Los datos y las dependencias conservan sus propias licencias.

- [Calles](public/providencia.json) y [entorno](public/detalle.json) de [© colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Extracto vial vía [BBBike](https://extract.bbbike.org/).
- El parque Inés de Suárez, Los Jardines de Providencia y la Escuela de Carabineros usan senderos, rejas, lagunas y árboles de OpenStreetMap. Las fachadas y el mobiliario son aproximaciones, con fotos de [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Parque_In%C3%A9s_de_Su%C3%A1rez) solo como referencia visual.
- Las bencineras, sus marcas y sus techos provienen de OpenStreetMap vía Overpass. El trazado de accesos, surtidores y letreros es aproximado, los precios son referenciales y las fotos de [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Copec) se usaron solo como referencia visual.
- Los accesos al Metro y las pistas solo bus provienen de OpenStreetMap vía Overpass.
- Los edificios que faltan en OpenStreetMap se completaron con [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) (ODbL 1.0), descartando los que se superponen con edificios, calles, el río o parques.
- Las alturas faltantes se estimaron con la mediana de [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/) de 2023 dentro de cada edificio, redondeada a pisos de 3,2 m (ODbL 1.0). Las fachadas son aproximadas. Los colegios y centros de salud provienen de OpenStreetMap vía Overpass.
- El entorno contiene datos modificados de Copernicus Sentinel-2, 2026.
- [Elevaciones](src/elevation.json) y [perfil de la cordillera](public/relief.bin) derivados de [Terrain Tiles de Tilezen](https://registry.opendata.aws/terrain-tiles/).
- [Licencias de Three.js y DM Sans](public/credits.txt).
