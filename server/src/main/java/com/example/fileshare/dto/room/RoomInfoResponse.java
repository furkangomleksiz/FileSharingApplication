package com.example.fileshare.dto.room;

import lombok.Data;
import lombok.Builder;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class RoomInfoResponse {
    
    private Long roomId;
    private String code;
    private String name;
    private LocalDateTime createdAt;
    private Boolean active;
    private OwnerDto owner;
    private List<ParticipantDto> participants;
    
    @Data
    @Builder
    public static class OwnerDto {
        private Long id;
        private String email;
    }
    
    @Data
    @Builder
    public static class ParticipantDto {
        private Long id;
        private String email;
        private LocalDateTime joinedAt;
        private Boolean active;
    }
}
