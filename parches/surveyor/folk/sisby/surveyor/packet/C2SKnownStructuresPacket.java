package folk.sisby.surveyor.packet;

import com.google.common.collect.Multimap;
import folk.sisby.surveyor.Surveyor;
import net.minecraft.core.RegistryAccess;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.structure.Structure;

import java.util.List;
import java.util.Map;

public record C2SKnownStructuresPacket(Map<ResourceKey<Level>, Multimap<ResourceKey<Structure>, ChunkPos>> starts) implements C2SPacket {
    public static final CustomPacketPayload.Type<C2SKnownStructuresPacket> ID = new CustomPacketPayload.Type<>(Surveyor.id("c2s_known_structures"));
    public static final StreamCodec<RegistryFriendlyByteBuf, C2SKnownStructuresPacket> CODEC = SurveyorPacketCodecs.STRUCTURE_KEYS.map(C2SKnownStructuresPacket::new, C2SKnownStructuresPacket::starts);

    /**
     * ERDM: the server answers with everything missing from this packet, so a partial one would make it resend the rest on every join.
     * When it doesn't fit it isn't sent: the client keeps what it knows, and new structures still arrive while exploring.
     */
    @Override
    public List<SurveyorPacket> toPayloads(RegistryAccess registries) {
        int size = PacketLimit.size(CODEC, this, registries);
        if (size <= PacketLimit.MAX_C2S) return List.of(this);
        Surveyor.LOGGER.info("[Surveyor] Not sending known structures: {} bytes is over the server limit.", size);
        return List.of();
    }

    @Override
    public CustomPacketPayload.Type<C2SKnownStructuresPacket> type() {
        return ID;
    }
}
