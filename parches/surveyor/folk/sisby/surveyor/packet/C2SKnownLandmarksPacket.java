package folk.sisby.surveyor.packet;

import com.google.common.collect.HashMultimap;
import com.google.common.collect.Multimap;
import folk.sisby.surveyor.Surveyor;
import net.minecraft.core.RegistryAccess;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.Level;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record C2SKnownLandmarksPacket(Map<ResourceKey<Level>, Multimap<UUID, Identifier>> landmarks) implements C2SPacket {
    public static final CustomPacketPayload.Type<C2SKnownLandmarksPacket> ID = new CustomPacketPayload.Type<>(Surveyor.id("c2s_known_landmarks"));
    public static final StreamCodec<RegistryFriendlyByteBuf, C2SKnownLandmarksPacket> CODEC = SurveyorPacketCodecs.LANDMARK_KEYS.map(C2SKnownLandmarksPacket::new, C2SKnownLandmarksPacket::landmarks);

    public static C2SPacket of(ResourceKey<Level> dimension, Multimap<UUID, Identifier> landmarks) {
        return new C2SKnownLandmarksPacket(Map.of(dimension, landmarks));
    }

    /**
     * ERDM: trimmed to the server limit. The server sends back the ones left out.
     */
    @Override
    public List<SurveyorPacket> toPayloads(RegistryAccess registries) {
        C2SKnownLandmarksPacket packet = this;
        int size;
        while ((size = PacketLimit.size(CODEC, packet, registries)) > PacketLimit.MAX_C2S) {
            double keep = 0.9 * PacketLimit.MAX_C2S / size;
            Map<ResourceKey<Level>, Multimap<UUID, Identifier>> kept = new HashMap<>();
            packet.landmarks.forEach((dimension, keys) -> {
                Multimap<UUID, Identifier> some = HashMultimap.create();
                keys.entries().stream().limit((long) (keys.size() * keep)).forEach(e -> some.put(e.getKey(), e.getValue()));
                kept.put(dimension, some);
            });
            packet = new C2SKnownLandmarksPacket(kept);
        }
        return List.of(packet);
    }

    @Override
    public CustomPacketPayload.Type<C2SKnownLandmarksPacket> type() {
        return ID;
    }
}
