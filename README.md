# Launcher del Rincón

- `app/`: `Rincon.exe` (C#, .NET Framework 4.8). Compilar: `dotnet build app -c Release`.
- `exe/`: los `Rincon.exe` publicados. `launcher.json` apunta al vigente.
- `pruebas/`: comprueba el trato a los mods de cada jugador (se compila con `ModsPropios.cs`).
- `ui/`: la interfaz. Se actualiza sola en casa de cada jugador, sin instalar nada.
- `launcher.json`: versión de la app, huellas de la interfaz, dirección del server y novedades.
- `herramientas/pack.py`: cambia mods y versión de Minecraft de un pack.
- `herramientas/launcher.py`: novedades, interfaz y versión de la app.

## Canales
| | Jugadores | Pruebas |
|---|---|---|
| Launcher | `launcher` | `launcher-pruebas` |
| Esencial | `main` | `main-pruebas` |
| Gráficos Sofisticados | `sofisticado` | `sofisticado-pruebas` |

Un equipo entra al canal de pruebas con `rincon\canal.txt` = `pruebas`, dentro de la carpeta del launcher.

## Actualizar a los jugadores
1. Sobre la rama de pruebas: `pack.py version 26.4 --fabric X`, `actualizar`, `agregar` o `quitar`.
2. `launcher.py repartidos <repo>` si cambiaron mods. `pack.py validar` y `pack.py probar` tienen que salir bien. Commit y push a la rama de pruebas.
3. Abrir el juego en el canal de pruebas y entrar al server.
4. Con el visto bueno de Samuel, llevar la rama de pruebas a la de jugadores (merge) y publicar una novedad.
