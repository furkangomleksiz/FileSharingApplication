package com.example.fileshare.dto.websocket;

import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.Builder;

@Data
@EqualsAndHashCode(callSuper = true)
public class RelayChunkMessage extends WebSocketMessage {
    
    private RelayChunkPayload payload;
    
    @Data
    @Builder
    public static class RelayChunkPayload {
        private Long ticketId;
        private Integer seq;
        private Integer total;
        private String hash;
        private String bytesBase64;
    }
}
