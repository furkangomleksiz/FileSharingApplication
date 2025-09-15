package com.example.fileshare.dto.websocket;

import lombok.Data;
import lombok.EqualsAndHashCode;

@Data
@EqualsAndHashCode(callSuper = true)
public class JoinRoomMessage extends WebSocketMessage {
    // Room ID is inherited from parent
}
