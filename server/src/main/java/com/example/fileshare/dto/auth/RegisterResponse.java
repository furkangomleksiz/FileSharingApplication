package com.example.fileshare.dto.auth;

import lombok.Data;
import lombok.Builder;

@Data
@Builder
public class RegisterResponse {
    
    private String accessToken;
    private UserDto user;
    
    @Data
    @Builder
    public static class UserDto {
        private Long id;
        private String email;
    }
}
