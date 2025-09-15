package com.example.fileshare.service;

import com.example.fileshare.dto.room.*;
import com.example.fileshare.entity.Room;
import com.example.fileshare.entity.RoomParticipant;
import com.example.fileshare.entity.User;
import com.example.fileshare.exception.RoomNotFoundException;
import com.example.fileshare.exception.UserNotFoundException;
import com.example.fileshare.repository.RoomParticipantRepository;
import com.example.fileshare.repository.RoomRepository;
import com.example.fileshare.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class RoomService {
    
    private final RoomRepository roomRepository;
    private final UserRepository userRepository;
    private final RoomParticipantRepository roomParticipantRepository;
    
    private static final String CODE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final int CODE_LENGTH = 6;
    private final SecureRandom random = new SecureRandom();
    
    public CreateRoomResponse createRoom(CreateRoomRequest request, Long userId) {
        User owner = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));
        
        String code = generateUniqueRoomCode();
        
        Room room = Room.builder()
                .code(code)
                .name(request.getName())
                .owner(owner)
                .active(true)
                .build();
        
        room = roomRepository.save(room);
        
        // Add owner as participant
        RoomParticipant participation = RoomParticipant.builder()
                .room(room)
                .user(owner)
                .active(true)
                .build();
        
        roomParticipantRepository.save(participation);
        
        log.info("Room created: {} by user {}", code, owner.getEmail());
        
        return CreateRoomResponse.builder()
                .roomId(room.getId())
                .code(room.getCode())
                .build();
    }
    
    public JoinRoomResponse joinRoom(JoinRoomRequest request, Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));
        
        Room room = roomRepository.findByCode(request.getCode())
                .orElseThrow(() -> new RoomNotFoundException("Room not found"));
        
        if (!room.getActive()) {
            throw new RoomNotFoundException("Room is no longer active");
        }
        
        // Check if user is already a participant
        if (!roomParticipantRepository.existsByRoomIdAndUserId(room.getId(), userId)) {
            RoomParticipant participation = RoomParticipant.builder()
                    .room(room)
                    .user(user)
                    .active(true)
                    .build();
            
            roomParticipantRepository.save(participation);
        }
        
        log.info("User {} joined room {}", user.getEmail(), room.getCode());
        
        return JoinRoomResponse.builder()
                .roomId(room.getId())
                .code(room.getCode())
                .build();
    }
    
    @Transactional(readOnly = true)
    public RoomInfoResponse getRoomInfo(Long roomId) {
        Room room = roomRepository.findByIdWithDetails(roomId)
                .orElseThrow(() -> new RoomNotFoundException("Room not found"));
        
        return RoomInfoResponse.builder()
                .roomId(room.getId())
                .code(room.getCode())
                .name(room.getName())
                .createdAt(room.getCreatedAt())
                .active(room.getActive())
                .owner(RoomInfoResponse.OwnerDto.builder()
                        .id(room.getOwner().getId())
                        .email(room.getOwner().getEmail())
                        .build())
                .participants(room.getParticipants().stream()
                        .filter(RoomParticipant::getActive)
                        .map(p -> RoomInfoResponse.ParticipantDto.builder()
                                .id(p.getUser().getId())
                                .email(p.getUser().getEmail())
                                .joinedAt(p.getJoinedAt())
                                .active(p.getActive())
                                .build())
                        .collect(Collectors.toList()))
                .build();
    }
    
    public void leaveRoom(Long roomId, Long userId) {
        RoomParticipant participation = roomParticipantRepository.findByRoomIdAndUserId(roomId, userId)
                .orElseThrow(() -> new RuntimeException("User is not a participant in this room"));
        
        participation.setActive(false);
        roomParticipantRepository.save(participation);
        
        log.info("User {} left room {}", userId, roomId);
    }
    
    private String generateUniqueRoomCode() {
        String code;
        do {
            code = generateRandomCode();
        } while (roomRepository.existsByCode(code));
        return code;
    }
    
    private String generateRandomCode() {
        StringBuilder code = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            code.append(CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length())));
        }
        return code.toString();
    }
}
