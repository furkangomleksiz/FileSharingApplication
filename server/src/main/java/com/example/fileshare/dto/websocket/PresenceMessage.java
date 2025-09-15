package com.example.fileshare.dto.websocket;

import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.Builder;

@Data
@EqualsAndHashCode(callSuper = true)
public class PresenceMessage extends WebSocketMessage {
    
    private PresencePayload payload;
    
    @Data
    @Builder
    public static class PresencePayload {
        private Long userId;
        private String email;
        private PresenceState state;
    }
    
    public enum PresenceState {
        JOIN, LEAVE
    }
}
