package folk.sisby.surveyor.packet;

import com.google.common.collect.HashBasedTable;
import com.google.common.collect.Table;
import folk.sisby.surveyor.Surveyor;
import folk.sisby.surveyor.util.RegionPos;
import net.minecraft.core.RegistryAccess;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.Level;

import java.util.BitSet;
import java.util.Comparator;
import java.util.List;

public record C2SKnownTerrainPacket(Table<ResourceKey<Level>, RegionPos, BitSet> chunks) implements C2SPacket {
    public static final CustomPacketPayload.Type<C2SKnownTerrainPacket> ID = new CustomPacketPayload.Type<>(Surveyor.id("known_terrain"));
    public static final StreamCodec<RegistryFriendlyByteBuf, C2SKnownTerrainPacket> CODEC = SurveyorPacketCodecs.TERRAIN_KEYS.map(C2SKnownTerrainPacket::new, C2SKnownTerrainPacket::chunks);

    /**
     * ERDM: trimmed to the server limit, keeping the fullest regions. The server sends back the ones left out.
     */
    @Override
    public List<SurveyorPacket> toPayloads(RegistryAccess registries) {
        C2SKnownTerrainPacket packet = this;
        int size;
        while ((size = PacketLimit.size(CODEC, packet, registries)) > PacketLimit.MAX_C2S) {
            long keep = (long) (packet.chunks.size() * 0.9 * PacketLimit.MAX_C2S / size);
            Table<ResourceKey<Level>, RegionPos, BitSet> kept = HashBasedTable.create();
            packet.chunks.cellSet().stream()
                .sorted(Comparator.comparingInt((Table.Cell<ResourceKey<Level>, RegionPos, BitSet> c) -> c.getValue().cardinality()).reversed())
                .limit(keep)
                .forEach(c -> kept.put(c.getRowKey(), c.getColumnKey(), c.getValue()));
            packet = new C2SKnownTerrainPacket(kept);
        }
        return List.of(packet);
    }

    @Override
    public CustomPacketPayload.Type<C2SKnownTerrainPacket> type() {
        return ID;
    }
}
