package com.example.fileshare.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
@ConfigurationProperties(prefix = "app")
@Data
public class AppConfig {
    
    private Jwt jwt = new Jwt();
    private File file = new File();
    private Webrtc webrtc = new Webrtc();
    private Cors cors = new Cors();
    
    @Data
    public static class Jwt {
        private String secret;
        private Long expirationMs = 3600000L; // 1 hour
    }
    
    @Data
    public static class File {
        private Integer maxSizeMb = 100;
        private Integer maxFilesPerTransfer = 10;
    }
    
    @Data
    public static class Webrtc {
        private String iceStunUrls = "stun:stun.l.google.com:19302";
        private String turnUrl;
        private String turnUsername;
        private String turnPassword;
        
        public List<String> getStunServerList() {
            return List.of(iceStunUrls.split(","));
        }
    }
    
    @Data
    public static class Cors {
        private String allowedOrigins = "http://localhost:5173";
        
        public List<String> getAllowedOriginsList() {
            return List.of(allowedOrigins.split(","));
        }
    }
}
