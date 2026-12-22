# ERDM_Skins 0.1.0

Hace que la skin cambiada en el launcher (o en minecraft.net) se vea en el server sin esperar ni escribir comandos.

- Al entrar (a los 2 s y a los 75 s) compara la skin de la cuenta en Mojang con la última que vio. Si cambió, la pone con SkinsRestorer.
- Si el jugador eligió otra con `/skin`, no se la quita: le ofrece en el chat usar la nueva (`/miskin`).
- No usa MineSkin: la skin ya viene firmada por Mojang.
- `/miskin`: vuelve a la skin de la cuenta de Minecraft.

Compilar en Windows con JDK 25: `gradlew build`. Necesita `libs/SkinsRestorer.jar` (el mismo del server).
