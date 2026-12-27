# Datos del mapa

Scripts para regenerar los datos derivados de [public/providencia.json](../../public/providencia.json), [public/detalle.json](../../public/detalle.json) y [public/relief.bin](../../public/relief.bin). Se ejecutan desde la raíz del repositorio. El perfil de la cordillera se escribe directamente. Los demás scripts requieren `--write` para guardar cambios.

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
| 10 | `python3 tools/data/bus_lanes.py --write` | Pistas solo bus de OpenStreetMap por tramo y sentido de circulación |
| 11 | `python3 tools/data/turn_lanes.py --write` | Pistas para virar a la izquierda y virajes prohibidos de OpenStreetMap |

El paso 3 se niega a correr dos veces sobre el mismo mapa porque agrega edificios al final de la lista. Los índices de `levels`, `roofs`, `institutions`, `fuel` y `civic` dependen de ese orden, así que conviene correr los pasos en el orden de la tabla.

El script que convirtió el extracto de OpenStreetMap de BBBike en `providencia.json` y la capa de vegetación de Sentinel-2 no se conservaron. Para cambiar calles, parques o la vegetación hay que reconstruir esa conversión.

En `busLanes`, cada vía se indexa por su posición en la lista de calles y contiene una máscara por segmento. El bit menos significativo representa la pista derecha. Un valor negativo indica restricción matinal de 7.30 a 10.00. El simulador aplica ese horario todos los días.
