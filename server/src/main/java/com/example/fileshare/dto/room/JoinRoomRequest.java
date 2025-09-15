package com.example.fileshare.dto.room;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class JoinRoomRequest {
    
    @NotBlank(message = "Room code is required")
    @Pattern(regexp = "^[A-Z0-9]{6}$", message = "Room code must be 6 alphanumeric characters")
    private String code;
}
