package com.example.fileshare.dto.room;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CreateRoomRequest {
    
    @Size(max = 100, message = "Room name cannot exceed 100 characters")
    private String name;
}
