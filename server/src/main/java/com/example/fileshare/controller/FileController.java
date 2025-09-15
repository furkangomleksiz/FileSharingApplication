package com.example.fileshare.controller;

import com.example.fileshare.dto.file.FileTicketRequest;
import com.example.fileshare.dto.file.FileTicketResponse;
import com.example.fileshare.security.UserPrincipal;
import com.example.fileshare.service.FileTicketService;
import com.example.fileshare.service.RelayService;
import com.example.fileshare.service.SignalingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
@Slf4j
public class FileController {
    
    private final FileTicketService fileTicketService;
    private final RelayService relayService;
    private final SignalingService signalingService;
    
    @PostMapping("/ticket")
    public ResponseEntity<FileTicketResponse> createFileTicket(
            @Valid @RequestBody FileTicketRequest request,
            @AuthenticationPrincipal UserPrincipal user) {
        FileTicketResponse response = fileTicketService.createFileTicket(request, user.getId());
        return ResponseEntity.ok(response);
    }
    
    @PostMapping("/chunks/{ticketId}")
    public ResponseEntity<Map<String, Object>> uploadChunk(
            @PathVariable Long ticketId,
            @RequestBody Map<String, Object> chunkData,
            @AuthenticationPrincipal UserPrincipal user) {
        
        try {
            log.info("Received chunk upload for ticket {}: seq={}, total={}", 
                    ticketId, chunkData.get("seq"), chunkData.get("total"));
            
            // Extract chunk data
            Integer seq = (Integer) chunkData.get("seq");
            Integer total = (Integer) chunkData.get("total");
            String hash = (String) chunkData.get("hash");
            String bytesBase64 = (String) chunkData.get("bytesBase64");
            
            // Process the chunk
            relayService.processChunkHttp(ticketId, seq, total, hash, bytesBase64);
            
            // Return success response
            return ResponseEntity.ok(Map.of(
                "success", true,
                "ticketId", ticketId,
                "seq", seq,
                "message", "Chunk processed successfully"
            ));
            
        } catch (Exception e) {
            log.error("Error processing chunk for ticket {}: {}", ticketId, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                "success", false,
                "ticketId", ticketId,
                "error", e.getMessage()
            ));
        }
    }
    
    @PostMapping("/complete/{ticketId}")
    public ResponseEntity<Map<String, Object>> completeTransfer(
            @PathVariable Long ticketId,
            @RequestBody Map<String, String> request,
            @AuthenticationPrincipal UserPrincipal user) {
        
        try {
            String finalHash = request.get("finalHash");
            boolean success = relayService.completeTransferHttp(ticketId, finalHash);
            
            if (success) {
                // Get ticket details to find the room and notify other participants
                var ticket = fileTicketService.getTicketWithDetails(ticketId);
                if (ticket != null) {
                    signalingService.notifyFileAvailable(ticket.getRoom().getId(), ticketId, user.getId());
                    log.info("Notified room {} about file availability for ticket {}", ticket.getRoom().getId(), ticketId);
                }
            }
            
            return ResponseEntity.ok(Map.of(
                "success", success,
                "ticketId", ticketId,
                "message", success ? "Transfer completed successfully" : "Transfer completion failed"
            ));
            
        } catch (Exception e) {
            log.error("Error completing transfer for ticket {}: {}", ticketId, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                "success", false,
                "ticketId", ticketId,
                "error", e.getMessage()
            ));
        }
    }
    
    @GetMapping("/download/{ticketId}")
    public ResponseEntity<Map<String, Object>> downloadFile(
            @PathVariable Long ticketId,
            @AuthenticationPrincipal UserPrincipal user) {
        
        try {
            log.info("Download request for ticket {} from user {}", ticketId, user.getEmail());
            
            // Get the file data from relay service
            byte[] fileData = relayService.getFileData(ticketId);
            
            if (fileData == null) {
                return ResponseEntity.notFound().build();
            }
            
            // Get file metadata from ticket
            var ticket = fileTicketService.getTicketWithDetails(ticketId);
            if (ticket == null) {
                return ResponseEntity.notFound().build();
            }
            
            // Encode file data as base64 for JSON response
            String fileDataBase64 = java.util.Base64.getEncoder().encodeToString(fileData);
            
            return ResponseEntity.ok(Map.of(
                "success", true,
                "ticketId", ticketId,
                "fileData", fileDataBase64,
                "filename", ticket.getFilename(),
                "mimeType", ticket.getMimeType(),
                "size", ticket.getSize(),
                "message", "File downloaded successfully"
            ));
            
        } catch (Exception e) {
            log.error("Error downloading file for ticket {}: {}", ticketId, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                "success", false,
                "ticketId", ticketId,
                "error", e.getMessage()
            ));
        }
    }
}
