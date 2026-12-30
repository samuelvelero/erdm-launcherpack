package erdm.pase.mixin;

import erdm.pase.Pase;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientHandshakePacketListenerImpl;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.network.Connection;
import net.minecraft.network.protocol.cookie.ClientboundCookieRequestPacket;
import net.minecraft.network.protocol.cookie.ServerboundCookieResponsePacket;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ClientHandshakePacketListenerImpl.class)
abstract class EntradaMixin {
    @Shadow @Final private Minecraft minecraft;
    @Shadow @Final private ServerData serverData;
    @Shadow @Final private Connection connection;

    @Inject(method = "handleRequestCookie", at = @At("HEAD"), cancellable = true)
    private void erdm$pase(ClientboundCookieRequestPacket p, CallbackInfo ci) {
        if (!p.key().getNamespace().equals("erdm") || !p.key().getPath().startsWith("pase/")) return;
        byte[] r = serverData == null ? null : Pase.responder(minecraft.gameDirectory.toPath(), p.key().getPath().substring(5), minecraft.getUser().getName(), serverData.ip.toLowerCase(java.util.Locale.ROOT));
        connection.send(new ServerboundCookieResponsePacket(p.key(), r));
        ci.cancel();
    }
}
