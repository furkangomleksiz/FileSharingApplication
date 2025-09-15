package com.example.fileshare.dto.room;

import lombok.Data;
import lombok.Builder;

@Data
@Builder
public class JoinRoomResponse {
    
    private Long roomId;
    private String code;
}
