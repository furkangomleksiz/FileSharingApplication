package com.example.fileshare.websocket;

import com.example.fileshare.dto.websocket.*;
import com.example.fileshare.security.UserPrincipal;
import com.example.fileshare.service.SignalingService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.CloseStatus;

@Component
@RequiredArgsConstructor
@Slf4j
public class SignalingHandler implements WebSocketHandler {
    
    private final SignalingService signalingService;
    private final ObjectMapper objectMapper;
    
    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        UserPrincipal user = getUserFromSession(session);
        signalingService.addSession(session, user);
        log.info("WebSocket connection established for user: {}", user.getEmail());
    }
    
    @Override
    public void handleMessage(WebSocketSession session, org.springframework.web.socket.WebSocketMessage<?> message) throws Exception {
        if (!(message instanceof TextMessage)) {
            return;
        }
        
        TextMessage textMessage = (TextMessage) message;
        UserPrincipal user = getUserFromSession(session);
        
        String payload = textMessage.getPayload();
        log.debug("Received WebSocket message from user {}, payload length: {}", user.getEmail(), payload.length());
        
        try {
            // Parse as JsonNode first to get the type and roomId without instantiating abstract class
            com.fasterxml.jackson.databind.JsonNode jsonNode = objectMapper.readTree(payload);
            String messageType = jsonNode.get("type") != null ? jsonNode.get("type").asText() : null;
            
            if (messageType == null) {
                log.error("Message type is null for user {}", user.getEmail());
                sendErrorMessage(session, "Message type is required");
                return;
            }
            
            log.debug("Processing {} message for user {}", messageType, user.getEmail());
            
            // Parse to specific message type based on type field
            WebSocketMessage wsMessage = parseSpecificMessage(payload, messageType);
            
            if (wsMessage == null) {
                log.error("Failed to parse message type {} from user {}", messageType, user.getEmail());
                sendErrorMessage(session, "Unsupported message type: " + messageType);
                return;
            }
            
            signalingService.handleMessage(session, user, wsMessage);
        } catch (Exception e) {
            log.error("Error processing WebSocket message from user {}: {}", user.getEmail(), e.getMessage());
            sendErrorMessage(session, "Invalid message format: " + e.getMessage());
        }
    }
    
    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) throws Exception {
        UserPrincipal user = getUserFromSession(session);
        log.error("WebSocket transport error for user {}: {}", user.getEmail(), exception.getMessage());
    }
    
    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus closeStatus) throws Exception {
        UserPrincipal user = getUserFromSession(session);
        signalingService.removeSession(session, user);
        log.info("WebSocket connection closed for user: {} ({})", user.getEmail(), closeStatus);
    }
    
    @Override
    public boolean supportsPartialMessages() {
        return false;
    }
    
    private UserPrincipal getUserFromSession(WebSocketSession session) {
        return (UserPrincipal) session.getAttributes().get("user");
    }
    
    private WebSocketMessage parseSpecificMessage(String payload, String messageType) {
        try {
            return switch (messageType) {
                case "JOIN_ROOM" -> objectMapper.readValue(payload, JoinRoomMessage.class);
                case "LEAVE_ROOM" -> objectMapper.readValue(payload, LeaveRoomMessage.class);
                case "RELAY_CHUNK" -> objectMapper.readValue(payload, RelayChunkMessage.class);
                case "RELAY_COMPLETE" -> objectMapper.readValue(payload, RelayCompleteMessage.class);
                case "RELAY_ABORT" -> objectMapper.readValue(payload, RelayAbortMessage.class);
                case "PING" -> {
                    // Handle ping messages - create simple message
                    WebSocketMessage pingMessage = new WebSocketMessage() {
                        @Override
                        public String getType() { return "PING"; }
                        @Override
                        public Long getRoomId() { return null; }
                        @Override
                        public void setType(String type) {}
                        @Override
                        public void setRoomId(Long roomId) {}
                    };
                    yield pingMessage;
                }
                case "TRANSFER_COMPLETE" -> {
                    // Handle transfer complete notification - create simple message
                    WebSocketMessage completeMessage = new WebSocketMessage() {
                        @Override
                        public String getType() { return "TRANSFER_COMPLETE"; }
                        @Override
                        public Long getRoomId() { 
                            try {
                                com.fasterxml.jackson.databind.JsonNode jsonNode = objectMapper.readTree(payload);
                                return jsonNode.get("roomId") != null ? jsonNode.get("roomId").asLong() : null;
                            } catch (Exception e) {
                                log.error("Error parsing roomId from TRANSFER_COMPLETE message: {}", e.getMessage());
                                return null;
                            }
                        }
                        @Override
                        public void setType(String type) {}
                        @Override
                        public void setRoomId(Long roomId) {}
                    };
                    yield completeMessage;
                }
                default -> {
                    log.warn("Unknown message type: {}", messageType);
                    yield null;
                }
            };
        } catch (Exception e) {
            log.error("Error parsing WebSocket message for type {}: {}", messageType, e.getMessage());
            return null;
        }
    }

    private void sendErrorMessage(WebSocketSession session, String error) {
        try {
            // Properly escape the error message for JSON
            String escapedError = error.replace("\"", "\\\"")
                                       .replace("\n", "\\n")
                                       .replace("\r", "\\r")
                                       .replace("\t", "\\t");
            String errorMessage = "{\"type\":\"ERROR\",\"message\":\"" + escapedError + "\"}";
            session.sendMessage(new TextMessage(errorMessage));
        } catch (Exception e) {
            log.error("Failed to send error message: {}", e.getMessage());
        }
    }
}
