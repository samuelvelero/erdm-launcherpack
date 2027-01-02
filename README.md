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

## Actualizar el launcher de los jugadores
1. En `launcher-pruebas`: compilar, dejar el `.exe` en `exe/Rincon-<versión>.exe`, `launcher.py app …`, `launcher.py ui`, commit y push. Probarlo en un equipo del canal de pruebas.
2. Con el visto bueno de Samuel, en la rama `launcher`: `git checkout origin/launcher-pruebas -- app exe ui instalador herramientas pruebas README.md` (todo menos `launcher.json`, que tiene sus propias novedades).
3. `launcher.py ui`, `launcher.py app exe/Rincon-<versión>.exe https://github.com/samuelvelero/erdm-launcherpack/raw/launcher/exe/Rincon-<versión>.exe` y, si toca, `launcher.py novedad`. Commit y push: cada launcher lo recoge al abrirse o en media hora.

`ui/hoy-pruebas.js` simula la pestaña Hoy de Personalizar y es solo del canal de pruebas: `launcher.py ui` lo deja fuera en la rama `launcher`. El Ropero (`hoy.js`, `ropero.css` y los cambios de `accesorios.js`, `tienda.js`, `escena.js` e `index.html`) espera el visto bueno de Samuel: no llevarlo a `launcher` antes.

No borrar de `launcher` el `.exe` que anuncia `launcher.json`.
