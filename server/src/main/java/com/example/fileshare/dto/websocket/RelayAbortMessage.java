package com.example.fileshare.dto.websocket;

import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.Builder;

@Data
@EqualsAndHashCode(callSuper = true)
public class RelayAbortMessage extends WebSocketMessage {
    
    private RelayAbortPayload payload;
    
    @Data
    @Builder
    public static class RelayAbortPayload {
        private Long ticketId;
        private String reason;
    }
}
