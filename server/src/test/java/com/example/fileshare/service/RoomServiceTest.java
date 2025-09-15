package com.example.fileshare.service;

import com.example.fileshare.dto.room.CreateRoomRequest;
import com.example.fileshare.dto.room.CreateRoomResponse;
import com.example.fileshare.entity.User;
import com.example.fileshare.repository.RoomParticipantRepository;
import com.example.fileshare.repository.RoomRepository;
import com.example.fileshare.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomServiceTest {
    
    @Mock
    private RoomRepository roomRepository;
    
    @Mock
    private UserRepository userRepository;
    
    @Mock
    private RoomParticipantRepository roomParticipantRepository;
    
    @InjectMocks
    private RoomService roomService;
    
    @Test
    void createRoom_ShouldGenerateUniqueCode() {
        // Given
        User owner = User.builder()
                .id(1L)
                .email("test@example.com")
                .build();
        
        CreateRoomRequest request = new CreateRoomRequest();
        request.setName("Test Room");
        
        when(userRepository.findById(1L)).thenReturn(Optional.of(owner));
        when(roomRepository.existsByCode(anyString())).thenReturn(false);
        when(roomRepository.save(any())).thenAnswer(invocation -> {
            var room = invocation.getArgument(0);
            // Mock setting ID
            return room;
        });
        when(roomParticipantRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        
        // When
        CreateRoomResponse response = roomService.createRoom(request, 1L);
        
        // Then
        assertThat(response.getCode()).hasSize(6);
        assertThat(response.getCode()).matches("^[A-Z0-9]{6}$");
    }
}
