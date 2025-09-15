package com.example.fileshare.dto.websocket;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import lombok.Data;

// Removed @JsonTypeInfo to prevent duplicate type field
// Using manual message creation instead
@Data
public abstract class WebSocketMessage {
    private String type;
    private Long roomId;
}
