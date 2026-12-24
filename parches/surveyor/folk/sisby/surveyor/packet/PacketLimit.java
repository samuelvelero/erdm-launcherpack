package folk.sisby.surveyor.packet;

import io.netty.buffer.ByteBuf;
import io.netty.buffer.Unpooled;
import net.minecraft.core.RegistryAccess;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;

/**
 * ERDM: servers read at most 32767 bytes per client payload and disconnect whoever sends more.
 */
public final class PacketLimit {
    public static final int MAX_C2S = 30000;

    private PacketLimit() {
    }

    public static <T> int size(StreamCodec<? super RegistryFriendlyByteBuf, T> codec, T packet, RegistryAccess registries) {
        ByteBuf raw = Unpooled.buffer();
        try {
            RegistryFriendlyByteBuf buf = new RegistryFriendlyByteBuf(raw, registries);
            codec.encode(buf, packet);
            return buf.readableBytes();
        } finally {
            raw.release();
        }
    }
}
