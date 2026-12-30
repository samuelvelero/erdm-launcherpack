# ERDM_Skins 0.2.0

Hace que la skin cambiada en el launcher (o en minecraft.net) se vea en el server sin esperar ni escribir comandos.

- Launcher con el Discord vinculado: la skin elegida ahí (imagen propia o de un nombre, también en cuentas que no son de Microsoft) llega sola, al entrar o en 30 s si ya está dentro. La app web la guarda por cuenta de Discord y DiscordSRV dice de quién es: nadie puede cambiar la de otro. Usa la url y la clave de ERDM_Enlace.
- Una imagen propia necesita la firma de Mojang: la pide el generador de SkinsRestorer (MineSkin, un servicio externo), una vez por imagen. Si la imagen es la de una cuenta, se usa la de esa cuenta y no sale nada.
- Sin launcher vinculado: al entrar (a los 2 s y a los 75 s) compara la skin de la cuenta en Mojang con la última que vio. Si cambió, la pone con SkinsRestorer.
- Si el jugador eligió otra con `/skin`, no se la quita: le ofrece en el chat usar la nueva (`/miskin`).
- `/miskin`: vuelve a la skin de la cuenta de Minecraft.

Compilar en Windows con JDK 25: `gradlew build`. Necesita `libs/SkinsRestorer.jar` (el mismo del server).
