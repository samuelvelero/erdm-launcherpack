# Surveyor 1.2.4+26.3.erdm.1

Surveyor (LGPL-3.0, https://github.com/sisby-folk/surveyor) manda al entrar todo lo que el jugador ya conoce en un solo paquete. El server acepta 32767 bytes por paquete y expulsa a quien se pasa: 28 638 estructuras son unos 230 KB.

Cambios sobre `surveyor-1.2.4-26.3.jar`:
- `C2SKnownStructuresPacket`: si pasa de 30 000 bytes no se manda. Partirlo no sirve: el server contesta a cada trozo con todo lo que falta en él.
- `C2SKnownTerrainPacket` y `C2SKnownLandmarksPacket`: se recortan a 30 000 bytes; el server reenvía lo que quede fuera.
- `SyncLandmarksAddedPacket`: se parte a los 30 000 bytes en vez de 1 MB (cambia la constante del .class).

El mapa explorado del jugador no se toca. `Prueba.java` comprueba los límites dentro de Fabric.
