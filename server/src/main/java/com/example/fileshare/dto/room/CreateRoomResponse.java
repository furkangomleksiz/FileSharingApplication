package com.example.fileshare.dto.room;

import lombok.Data;
import lombok.Builder;

@Data
@Builder
public class CreateRoomResponse {
    
    private Long roomId;
    private String code;
}
