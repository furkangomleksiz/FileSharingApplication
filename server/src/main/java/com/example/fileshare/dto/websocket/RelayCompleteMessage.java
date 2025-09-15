package com.example.fileshare.dto.websocket;

import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.Builder;

@Data
@EqualsAndHashCode(callSuper = true)
public class RelayCompleteMessage extends WebSocketMessage {
    
    private RelayCompletePayload payload;
    
    @Data
    @Builder
    public static class RelayCompletePayload {
        private Long ticketId;
        private String finalHash;
    }
}
