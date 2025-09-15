package com.example.fileshare.service;

import com.example.fileshare.dto.websocket.*;
import com.example.fileshare.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;

@Service
@RequiredArgsConstructor
@Slf4j
public class SignalingService {
    
    private final ObjectMapper objectMapper;
    private final RelayService relayService;
    
    // userId -> WebSocketSession
    private final Map<Long, WebSocketSession> userSessions = new ConcurrentHashMap<>();
    
    // roomId -> Set of userIds
    private final Map<Long, Set<Long>> roomParticipants = new ConcurrentHashMap<>();
    
    public void addSession(WebSocketSession session, UserPrincipal user) {
        userSessions.put(user.getId(), session);
        log.info("Added WebSocket session for user {} (ID: {}). Total sessions: {}", 
                user.getEmail(), user.getId(), userSessions.size());
        log.info("All active session user IDs: {}", userSessions.keySet());
    }
    
    public void removeSession(WebSocketSession session, UserPrincipal user) {
        userSessions.remove(user.getId());
        
        // Remove from all rooms
        roomParticipants.values().forEach(participants -> participants.remove(user.getId()));
        
        // Notify other participants
        roomParticipants.forEach((roomId, participants) -> {
            if (!participants.isEmpty()) {
                PresenceMessage presenceMessage = new PresenceMessage();
                presenceMessage.setType("PRESENCE");
                presenceMessage.setRoomId(roomId);
                presenceMessage.setPayload(PresenceMessage.PresencePayload.builder()
                        .userId(user.getId())
                        .email(user.getEmail())
                        .state(PresenceMessage.PresenceState.LEAVE)
                        .build());
                
                broadcastToRoom(roomId, presenceMessage, user.getId());
            }
        });
    }
    
    public void handleMessage(WebSocketSession session, UserPrincipal user, WebSocketMessage message) {
        String messageType = message != null ? message.getType() : "null";
        log.info("SignalingService handling message type: {} from user: {} (ID: {})", 
                messageType, user.getEmail(), user.getId());
        
        if (message == null) {
            log.error("Received null WebSocket message from user {}", user.getEmail());
            return;
        }
        
        if (message.getType() == null) {
            log.error("Received WebSocket message with null type from user {}: {}", user.getEmail(), message);
            return;
        }
        
        try {
            switch (message.getType()) {
                case "JOIN_ROOM" -> {
                    log.info("Processing JOIN_ROOM message");
                    handleJoinRoom(user, (JoinRoomMessage) message);
                }
                case "LEAVE_ROOM" -> {
                    log.info("Processing LEAVE_ROOM message");
                    handleLeaveRoom(user, (LeaveRoomMessage) message);
                }
                case "RELAY_CHUNK" -> {
                    log.info("Processing RELAY_CHUNK message");
                    handleRelayChunk(user, (RelayChunkMessage) message);
                }
                case "RELAY_COMPLETE" -> {
                    log.info("Processing RELAY_COMPLETE message");
                    handleRelayComplete(user, (RelayCompleteMessage) message);
                }
                case "RELAY_ABORT" -> {
                    log.info("Processing RELAY_ABORT message");
                    handleRelayAbort(user, (RelayAbortMessage) message);
                }
                case "PING" -> {
                    log.debug("Received PING from user {}", user.getEmail());
                    handlePing(user, message);
                }
                case "TRANSFER_COMPLETE" -> {
                    log.info("Received TRANSFER_COMPLETE notification from user {}", user.getEmail());
                    handleTransferComplete(user, message);
                }
                default -> log.warn("Unknown message type: {}", message.getType());
            }
        } catch (Exception e) {
            log.error("Error handling WebSocket message type {}: {}", message.getType(), e.getMessage(), e);
        }
    }
    
    private void handleJoinRoom(UserPrincipal user, JoinRoomMessage message) {
        Long roomId = message.getRoomId();
        
        if (roomId == null) {
            log.error("JOIN_ROOM message from user {} has null roomId", user.getEmail());
            return;
        }
        
        log.info("Processing JOIN_ROOM for user {} (ID: {}) in room {}", user.getEmail(), user.getId(), roomId);
        
        Set<Long> participants = roomParticipants.computeIfAbsent(roomId, k -> new CopyOnWriteArraySet<>());
        boolean wasEmpty = participants.isEmpty();
        boolean wasAlreadyParticipant = participants.contains(user.getId());
        
        participants.add(user.getId());
        
        log.info("User {} (ID: {}) joined room {} - wasEmpty: {}, wasAlreadyParticipant: {}, total participants: {}", 
                user.getEmail(), user.getId(), roomId, wasEmpty, wasAlreadyParticipant, participants.size());
        
        // Log all current participants
        log.info("Current participants in room {}: {}", roomId, participants);
        log.info("Current user sessions: {}", userSessions.keySet());
        
        // Notify other participants about the new joiner (always send, even if rejoining)
        PresenceMessage presenceMessage = new PresenceMessage();
        presenceMessage.setType("PRESENCE");
        presenceMessage.setRoomId(roomId);
        presenceMessage.setPayload(PresenceMessage.PresencePayload.builder()
                .userId(user.getId())
                .email(user.getEmail())
                .state(PresenceMessage.PresenceState.JOIN)
                .build());
        
        log.debug("Created presence message: type={}, roomId={}, payload={}", 
                presenceMessage.getType(), presenceMessage.getRoomId(), presenceMessage.getPayload());
        
        if (participants.size() > 1) {
            log.info("Broadcasting join notification to {} other participants", participants.size() - 1);
            log.info("PRESENCE message being broadcast: type={}, roomId={}, payload={}", 
                    presenceMessage.getType(), presenceMessage.getRoomId(), presenceMessage.getPayload());
            broadcastToRoom(roomId, presenceMessage, user.getId());
        } else {
            log.info("User {} is the only participant in room {}", user.getEmail(), roomId);
        }
        
        // Send a test message back to the sender to verify WebSocket communication
        try {
            String testMessage = "{\"type\":\"TEST\",\"message\":\"JOIN_ROOM received\",\"roomId\":" + roomId + "}";
            userSessions.get(user.getId()).sendMessage(new org.springframework.web.socket.TextMessage(testMessage));
            log.info("Sent test message back to user {}", user.getEmail());
        } catch (Exception e) {
            log.error("Failed to send test message to user {}: {}", user.getEmail(), e.getMessage());
        }
    }
    
    private void handleLeaveRoom(UserPrincipal user, LeaveRoomMessage message) {
        Long roomId = message.getRoomId();
        
        Set<Long> participants = roomParticipants.get(roomId);
        if (participants != null) {
            participants.remove(user.getId());
            
            // Notify other participants
            PresenceMessage presenceMessage = new PresenceMessage();
            presenceMessage.setType("PRESENCE");
            presenceMessage.setRoomId(roomId);
            presenceMessage.setPayload(PresenceMessage.PresencePayload.builder()
                    .userId(user.getId())
                    .email(user.getEmail())
                    .state(PresenceMessage.PresenceState.LEAVE)
                    .build());
            
            broadcastToRoom(roomId, presenceMessage, user.getId());
        }
        
        log.info("User {} left room {}", user.getEmail(), roomId);
    }
    
    
    private void handleRelayChunk(UserPrincipal user, RelayChunkMessage message) {
        try {
            // Process the chunk in relay service
            relayService.processChunk(user.getId(), message);
            
            // Send acknowledgment back to sender
            sendChunkAcknowledgment(user.getId(), message.getPayload().getTicketId(), 
                    message.getPayload().getSeq(), true, null);
            
            log.debug("Processed relay chunk {} for ticket {} from user {}", 
                    message.getPayload().getSeq(), message.getPayload().getTicketId(), user.getEmail());
        } catch (Exception e) {
            log.error("Error processing chunk {} for ticket {}: {}", 
                    message.getPayload().getSeq(), message.getPayload().getTicketId(), e.getMessage());
            
            // Send error acknowledgment
            sendChunkAcknowledgment(user.getId(), message.getPayload().getTicketId(), 
                    message.getPayload().getSeq(), false, e.getMessage());
        }
    }
    
    private void handleRelayComplete(UserPrincipal user, RelayCompleteMessage message) {
        // Complete the transfer and notify intended recipient
        boolean success = relayService.completeTransfer(user.getId(), message);
        if (success) {
            // Notify other participants that file is available for download
            notifyFileAvailable(message.getRoomId(), message.getPayload().getTicketId(), user.getId());
        }
    }
    
    private void handleRelayAbort(UserPrincipal user, RelayAbortMessage message) {
        relayService.abortTransfer(user.getId(), message);
        // Notify other participants about transfer failure
        notifyTransferFailed(message.getRoomId(), message.getPayload().getTicketId(), 
                message.getPayload().getReason(), user.getId());
    }
    
    private void broadcastToRoom(Long roomId, WebSocketMessage message, Long excludeUserId) {
        Set<Long> participants = roomParticipants.get(roomId);
        if (participants == null) {
            log.warn("No participants found for room {}", roomId);
            return;
        }
        
        int messagesSent = 0;
        for (Long participantId : participants) {
            if (!participantId.equals(excludeUserId)) {
                sendToUser(participantId, message);
                messagesSent++;
            }
        }
        
        log.info("Broadcast message type {} to {} participants in room {} (excluded user {})", 
                message.getType(), messagesSent, roomId, excludeUserId);
        log.info("All participants in room {}: {}", roomId, participants);
        log.info("Active user sessions: {}", userSessions.keySet());
    }
    
    private void sendToUser(Long userId, WebSocketMessage message) {
        WebSocketSession session = userSessions.get(userId);
        if (session != null && session.isOpen()) {
            try {
                String messageJson = objectMapper.writeValueAsString(message);
                log.debug("Sending JSON to user {}: {}", userId, messageJson);
                session.sendMessage(new TextMessage(messageJson));
                log.info("Successfully sent message type {} to user {} (session: {})", 
                        message.getType(), userId, session.getId());
                log.debug("Message content sent: {}", messageJson);
            } catch (Exception e) {
                log.error("Failed to send message to user {}: {}", userId, e.getMessage(), e);
            }
        } else {
            String sessionState = session != null ? "closed" : "null";
            log.warn("Cannot send message type {} to user {} - session state: {} (total sessions: {})", 
                    message.getType(), userId, sessionState, userSessions.size());
            
            // Log all active sessions for debugging
            log.debug("Active sessions: {}", userSessions.keySet());
        }
    }
    
    public void notifyFileAvailable(Long roomId, Long ticketId, Long senderUserId) {
        // Create file available notification with download info
        String notificationJson = String.format(
            "{\"type\":\"FILE_AVAILABLE\",\"roomId\":%d,\"payload\":{\"ticketId\":%d,\"senderUserId\":%d}}",
            roomId, ticketId, senderUserId
        );
        
        Set<Long> participants = roomParticipants.get(roomId);
        if (participants != null) {
            for (Long participantId : participants) {
                if (!participantId.equals(senderUserId)) {
                    WebSocketSession session = userSessions.get(participantId);
                    if (session != null && session.isOpen()) {
                        try {
                            session.sendMessage(new TextMessage(notificationJson));
                            log.info("Notified user {} that file is available for ticket {}", participantId, ticketId);
                        } catch (Exception e) {
                            log.error("Failed to notify user {} about file availability: {}", participantId, e.getMessage());
                        }
                    }
                }
            }
        }
    }
    
    private void notifyTransferFailed(Long roomId, Long ticketId, String reason, Long senderUserId) {
        // Create transfer failed notification
        String notificationJson = String.format(
            "{\"type\":\"TRANSFER_FAILED\",\"roomId\":%d,\"ticketId\":%d,\"reason\":\"%s\",\"senderUserId\":%d}",
            roomId, ticketId, reason.replace("\"", "\\\""), senderUserId
        );
        
        Set<Long> participants = roomParticipants.get(roomId);
        if (participants != null) {
            for (Long participantId : participants) {
                if (!participantId.equals(senderUserId)) {
                    WebSocketSession session = userSessions.get(participantId);
                    if (session != null && session.isOpen()) {
                        try {
                            session.sendMessage(new TextMessage(notificationJson));
                            log.info("Notified user {} that transfer failed for ticket {}: {}", participantId, ticketId, reason);
                        } catch (Exception e) {
                            log.error("Failed to notify user {} about transfer failure: {}", participantId, e.getMessage());
                        }
                    }
                }
            }
        }
    }
    
    private void handlePing(UserPrincipal user, WebSocketMessage message) {
        // Respond with PONG to keep connection alive
        WebSocketSession session = userSessions.get(user.getId());
        if (session != null && session.isOpen()) {
            try {
                String pongMessage = "{\"type\":\"PONG\",\"roomId\":null}";
                session.sendMessage(new TextMessage(pongMessage));
                log.debug("Sent PONG response to user {}", user.getEmail());
            } catch (Exception e) {
                log.error("Failed to send PONG response to user {}: {}", user.getEmail(), e.getMessage());
            }
        }
    }
    
    private void handleTransferComplete(UserPrincipal user, WebSocketMessage message) {
        // Notify other participants in the room about transfer completion
        Long roomId = message.getRoomId();
        if (roomId != null) {
            log.info("Broadcasting transfer completion notification for room {} from user {}", roomId, user.getEmail());
            // This is just a notification, so we can broadcast it to other participants
            broadcastToRoom(roomId, message, user.getId());
        }
    }
    
    private void sendChunkAcknowledgment(Long userId, Long ticketId, Integer chunkSeq, boolean success, String error) {
        WebSocketSession session = userSessions.get(userId);
        if (session != null && session.isOpen()) {
            try {
                String ackMessage = String.format(
                    "{\"type\":\"CHUNK_ACK\",\"ticketId\":%d,\"seq\":%d,\"success\":%s%s}",
                    ticketId, chunkSeq, success,
                    error != null ? ",\"error\":\"" + error.replace("\"", "\\\"") + "\"" : ""
                );
                session.sendMessage(new TextMessage(ackMessage));
                log.debug("Sent chunk acknowledgment for ticket {} chunk {} to user {} (success: {})", 
                        ticketId, chunkSeq, userId, success);
            } catch (Exception e) {
                log.error("Failed to send chunk acknowledgment to user {}: {}", userId, e.getMessage());
            }
        }
    }
}
