package com.example.fileshare.service;

import com.example.fileshare.dto.websocket.RelayAbortMessage;
import com.example.fileshare.dto.websocket.RelayChunkMessage;
import com.example.fileshare.dto.websocket.RelayCompleteMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.security.MessageDigest;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
@Slf4j
public class RelayService {
    
    private final FileTicketService fileTicketService;
    
    // ticketId -> Transfer state
    private final Map<Long, RelayTransferState> activeTransfers = new ConcurrentHashMap<>();
    
    // ticketId -> Completed file data (for download)
    private final Map<Long, byte[]> completedFiles = new ConcurrentHashMap<>();
    
    public void processChunk(Long senderId, RelayChunkMessage message) {
        Long ticketId = message.getPayload().getTicketId();
        
        RelayTransferState state = activeTransfers.computeIfAbsent(ticketId, 
                k -> new RelayTransferState(message.getPayload().getTotal()));
        
        try {
            byte[] chunkData = Base64.getDecoder().decode(message.getPayload().getBytesBase64());
            
            // Verify chunk hash
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String computedHash = Base64.getEncoder().encodeToString(md.digest(chunkData));
            
            if (!computedHash.equals(message.getPayload().getHash())) {
                log.error("Chunk hash mismatch for ticket {} chunk {}", ticketId, message.getPayload().getSeq());
                abortTransfer(senderId, createAbortMessage(ticketId, "Chunk hash verification failed"));
                return;
            }
            
            state.addChunk(message.getPayload().getSeq(), chunkData);
            
            log.debug("Processed chunk {} of {} for ticket {}", 
                    message.getPayload().getSeq(), message.getPayload().getTotal(), ticketId);
            
        } catch (Exception e) {
            log.error("Error processing chunk for ticket {}: {}", ticketId, e.getMessage());
            abortTransfer(senderId, createAbortMessage(ticketId, "Error processing chunk: " + e.getMessage()));
        }
    }
    
    public boolean completeTransfer(Long senderId, RelayCompleteMessage message) {
        Long ticketId = message.getPayload().getTicketId();
        RelayTransferState state = activeTransfers.get(ticketId);
        
        if (state == null) {
            log.warn("No transfer state found for ticket {}", ticketId);
            return false;
        }
        
        try {
            // Verify all chunks received
            if (!state.isComplete()) {
                log.error("Transfer completion requested but chunks missing for ticket {}", ticketId);
                abortTransfer(senderId, createAbortMessage(ticketId, "Missing chunks"));
                return false;
            }
            
            // Verify final hash
            byte[] fileData = state.assembleFile();
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String computedHash = Base64.getEncoder().encodeToString(md.digest(fileData));
            
            if (!computedHash.equals(message.getPayload().getFinalHash())) {
                log.error("Final hash mismatch for ticket {}", ticketId);
                abortTransfer(senderId, createAbortMessage(ticketId, "Final hash verification failed"));
                return false;
            }
            
            // Update ticket status and hash
            fileTicketService.updateTicketStatus(ticketId, 
                    com.example.fileshare.entity.FileTicket.TransferStatus.COMPLETED);
            fileTicketService.updateTicketHash(ticketId, computedHash);
            
            // Store completed file for download
            completedFiles.put(ticketId, fileData);
            
            // Clean up transfer state
            activeTransfers.remove(ticketId);
            
            log.info("Relay transfer completed successfully for ticket {}", ticketId);
            return true;
            
        } catch (Exception e) {
            log.error("Error completing transfer for ticket {}: {}", ticketId, e.getMessage());
            abortTransfer(senderId, createAbortMessage(ticketId, "Error completing transfer: " + e.getMessage()));
            return false;
        }
    }
    
    public void abortTransfer(Long senderId, RelayAbortMessage message) {
        Long ticketId = message.getPayload().getTicketId();
        
        // Update ticket status
        try {
            fileTicketService.updateTicketStatus(ticketId, 
                    com.example.fileshare.entity.FileTicket.TransferStatus.FAILED);
        } catch (Exception e) {
            log.warn("Failed to update ticket status for aborted transfer {}: {}", ticketId, e.getMessage());
        }
        
        // Clean up
        activeTransfers.remove(ticketId);
        
        log.info("Relay transfer aborted for ticket {}: {}", ticketId, message.getPayload().getReason());
    }
    
    private RelayAbortMessage createAbortMessage(Long ticketId, String reason) {
        RelayAbortMessage message = new RelayAbortMessage();
        message.setType("RELAY_ABORT");
        message.setPayload(RelayAbortMessage.RelayAbortPayload.builder()
                .ticketId(ticketId)
                .reason(reason)
                .build());
        return message;
    }
    
    // HTTP-based chunk processing methods
    public void processChunkHttp(Long ticketId, Integer seq, Integer total, String hash, String bytesBase64) {
        RelayTransferState state = activeTransfers.computeIfAbsent(ticketId, 
                k -> new RelayTransferState(total));
        
        try {
            byte[] chunkData = Base64.getDecoder().decode(bytesBase64);
            
            // Verify chunk hash
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String computedHash = Base64.getEncoder().encodeToString(md.digest(chunkData));
            
            if (!computedHash.equals(hash)) {
                log.error("Chunk hash mismatch for ticket {} chunk {}", ticketId, seq);
                throw new RuntimeException("Chunk hash verification failed");
            }
            
            state.addChunk(seq, chunkData);
            
            log.info("Processed HTTP chunk {} of {} for ticket {}", seq, total, ticketId);
            
        } catch (Exception e) {
            log.error("Error processing HTTP chunk for ticket {}: {}", ticketId, e.getMessage());
            throw new RuntimeException("Error processing chunk: " + e.getMessage(), e);
        }
    }
    
    public boolean completeTransferHttp(Long ticketId, String finalHash) {
        RelayTransferState state = activeTransfers.get(ticketId);
        
        if (state == null) {
            log.warn("No transfer state found for ticket {}", ticketId);
            return false;
        }
        
        try {
            // Verify all chunks received
            if (!state.isComplete()) {
                log.error("Transfer completion requested but chunks missing for ticket {}", ticketId);
                return false;
            }
            
            // Verify final hash
            byte[] fileData = state.assembleFile();
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String computedHash = Base64.getEncoder().encodeToString(md.digest(fileData));
            
            if (!computedHash.equals(finalHash)) {
                log.error("Final hash mismatch for ticket {}", ticketId);
                return false;
            }
            
            // Update ticket status and hash
            fileTicketService.updateTicketStatus(ticketId, 
                    com.example.fileshare.entity.FileTicket.TransferStatus.COMPLETED);
            fileTicketService.updateTicketHash(ticketId, computedHash);
            
            // Store completed file for download
            completedFiles.put(ticketId, fileData);
            
            // Clean up transfer state
            activeTransfers.remove(ticketId);
            
            log.info("HTTP relay transfer completed successfully for ticket {}", ticketId);
            return true;
            
        } catch (Exception e) {
            log.error("Error completing HTTP transfer for ticket {}: {}", ticketId, e.getMessage());
            return false;
        }
    }
    
    public byte[] getFileData(Long ticketId) {
        byte[] fileData = completedFiles.get(ticketId);
        if (fileData != null) {
            log.info("Retrieved file data for ticket {} ({} bytes)", ticketId, fileData.length);
            return fileData;
        } else {
            log.warn("No file data found for ticket {}", ticketId);
            return null;
        }
    }
    
    private static class RelayTransferState {
        private final Map<Integer, byte[]> chunks = new ConcurrentHashMap<>();
        private final int totalChunks;
        
        public RelayTransferState(int totalChunks) {
            this.totalChunks = totalChunks;
        }
        
        public void addChunk(int seq, byte[] data) {
            chunks.put(seq, data);
        }
        
        public boolean isComplete() {
            return chunks.size() == totalChunks;
        }
        
        public byte[] assembleFile() {
            if (!isComplete()) {
                throw new IllegalStateException("Cannot assemble incomplete file");
            }
            
            int totalSize = chunks.values().stream().mapToInt(chunk -> chunk.length).sum();
            byte[] fileData = new byte[totalSize];
            int offset = 0;
            
            for (int i = 0; i < totalChunks; i++) {
                byte[] chunk = chunks.get(i);
                if (chunk == null) {
                    throw new IllegalStateException("Missing chunk " + i);
                }
                System.arraycopy(chunk, 0, fileData, offset, chunk.length);
                offset += chunk.length;
            }
            
            return fileData;
        }
    }
}
