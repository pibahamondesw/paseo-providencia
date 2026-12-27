# Datos del mapa

Scripts para regenerar los datos derivados de [public/providencia.json](../../public/providencia.json), [public/detalle.json](../../public/detalle.json) y [src/relief.json](../../src/relief.json). Se ejecutan desde la raíz del repositorio. Sin `--write` solo informan qué cambiaría.

Las descargas quedan en `tools/data/.cache/`, que Git ignora. Requieren Python 3 con las dependencias de [requirements.txt](requirements.txt) y Node.js para leer la ciudad con el mismo código del juego.

| Paso | Comando | Resultado |
| --- | --- | --- |
| 1 | `python3 tools/data/building_levels.py --write` | Pisos de los edificios sin altura en OpenStreetMap, según la mediana de Google Open Buildings 2.5D (2023) |
| 2 | `python3 tools/data/institutions.py --write` | Colegios y centros de salud de OpenStreetMap asociados a la entrada de su edificio |
| 3 | `python3 tools/data/microsoft_footprints.py --write` | Edificios que faltan en OpenStreetMap, tomados de Microsoft Global ML Building Footprints |
| 4 | `python3 tools/data/metro.py --write` | Accesos reales al Metro desde OpenStreetMap |
| 5 | `python3 tools/data/sector.py --write` | Senderos, rejas, lagunas, canchas y terminaciones del sector del parque Inés de Suárez desde OpenStreetMap |
| 6 | `python3 tools/data/fuel_stations.py --write` | Bencineras de OpenStreetMap con su marca, su techo y su tienda |
| 7 | `python3 tools/data/bus_stops.py --write` | Nombre, código y recorridos de cada paradero desde OpenStreetMap |
| 8 | `python3 tools/data/civic_buildings.py --write` | Iglesias, colegios, hospitales, teatros, hoteles, embajadas y edificios públicos de OpenStreetMap |
| 9 | `python3 tools/data/relief.py` | Perfil de la cordillera desde Terrain Tiles de Tilezen |

El paso 3 se niega a correr dos veces sobre el mismo mapa porque agrega edificios al final de la lista. Los índices de `levels`, `roofs`, `institutions`, `fuel` y `civic` dependen de ese orden, así que conviene correr los pasos en el orden de la tabla.

El script que convirtió el extracto de OpenStreetMap de BBBike en `providencia.json` y la capa de vegetación de Sentinel-2 no se conservaron. Para cambiar calles, parques o la vegetación hay que reconstruir esa conversión.
