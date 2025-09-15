package com.example.fileshare.service;

import com.example.fileshare.config.AppConfig;
import com.example.fileshare.dto.file.FileTicketRequest;
import com.example.fileshare.dto.file.FileTicketResponse;
import com.example.fileshare.entity.FileTicket;
import com.example.fileshare.entity.Room;
import com.example.fileshare.entity.User;
import com.example.fileshare.exception.FileTooLargeException;
import com.example.fileshare.exception.InvalidFileException;
import com.example.fileshare.exception.RoomNotFoundException;
import com.example.fileshare.exception.UserNotFoundException;
import com.example.fileshare.repository.FileTicketRepository;
import com.example.fileshare.repository.RoomRepository;
import com.example.fileshare.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class FileTicketService {
    
    private final FileTicketRepository fileTicketRepository;
    private final UserRepository userRepository;
    private final RoomRepository roomRepository;
    private final AppConfig appConfig;
    
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
            "image/jpeg", "image/png", "image/gif", "image/webp",
            "video/mp4", "video/webm", "video/avi", "video/mov",
            "audio/mp3", "audio/wav", "audio/ogg", "audio/m4a",
            "application/pdf", "application/zip", "application/x-zip-compressed",
            "text/plain", "text/csv", "application/json",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    );
    
    public FileTicketResponse createFileTicket(FileTicketRequest request, Long userId) {
        User sender = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));
        
        Room room = roomRepository.findById(request.getRoomId())
                .orElseThrow(() -> new RoomNotFoundException("Room not found"));
        
        validateFile(request);
        
        FileTicket ticket = FileTicket.builder()
                .room(room)
                .sender(sender)
                .filename(request.getFilename())
                .size(request.getSize())
                .mimeType(request.getMime())
                .status(FileTicket.TransferStatus.PENDING)
                .build();
        
        ticket = fileTicketRepository.save(ticket);
        
        log.info("File ticket created: {} for file {} in room {}", 
                ticket.getId(), request.getFilename(), room.getCode());
        
        return FileTicketResponse.builder()
                .ticketId(ticket.getId())
                .build();
    }
    
    private void validateFile(FileTicketRequest request) {
        // Validate file size
        long maxSizeBytes = appConfig.getFile().getMaxSizeMb() * 1024L * 1024L;
        if (request.getSize() > maxSizeBytes) {
            throw new FileTooLargeException(
                    String.format("File size %d bytes exceeds maximum allowed size %d MB", 
                            request.getSize(), appConfig.getFile().getMaxSizeMb()));
        }
        
        // Validate MIME type
        if (!ALLOWED_MIME_TYPES.contains(request.getMime().toLowerCase())) {
            throw new InvalidFileException("File type " + request.getMime() + " is not allowed");
        }
        
        // Validate filename
        if (request.getFilename().contains("..") || request.getFilename().contains("/") || request.getFilename().contains("\\")) {
            throw new InvalidFileException("Invalid filename");
        }
    }
    
    public void updateTicketStatus(Long ticketId, FileTicket.TransferStatus status) {
        FileTicket ticket = fileTicketRepository.findById(ticketId)
                .orElseThrow(() -> new RuntimeException("File ticket not found"));
        
        ticket.setStatus(status);
        fileTicketRepository.save(ticket);
        
        log.info("File ticket {} status updated to {}", ticketId, status);
    }
    
    public void updateTicketHash(Long ticketId, String sha256Hash) {
        FileTicket ticket = fileTicketRepository.findById(ticketId)
                .orElseThrow(() -> new RuntimeException("File ticket not found"));
        
        ticket.setSha256Hash(sha256Hash);
        fileTicketRepository.save(ticket);
        
        log.info("File ticket {} hash updated", ticketId);
    }
    
    public FileTicket getTicketWithDetails(Long ticketId) {
        return fileTicketRepository.findByIdWithDetails(ticketId);
    }
}
