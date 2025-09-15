package com.example.fileshare.dto.file;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class FileTicketRequest {
    
    @NotNull(message = "Room ID is required")
    private Long roomId;
    
    @NotBlank(message = "Filename is required")
    @Size(max = 255, message = "Filename cannot exceed 255 characters")
    private String filename;
    
    @NotNull(message = "File size is required")
    @Positive(message = "File size must be positive")
    private Long size;
    
    @NotBlank(message = "MIME type is required")
    @Size(max = 100, message = "MIME type cannot exceed 100 characters")
    private String mime;
}
