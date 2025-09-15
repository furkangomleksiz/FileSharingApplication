package com.example.fileshare.config;

import com.example.fileshare.websocket.WebSocketAuthInterceptor;
import com.example.fileshare.websocket.SignalingHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;
import org.springframework.context.annotation.Bean;

@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketConfigurer {
    
    private final SignalingHandler signalingHandler;
    private final WebSocketAuthInterceptor authInterceptor;
    private final AppConfig appConfig;
    
    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(signalingHandler, "/ws")
                .addInterceptors(authInterceptor)
                .setAllowedOrigins(appConfig.getCors().getAllowedOriginsList().toArray(new String[0]));
    }
    
    @Bean
    public ServletServerContainerFactoryBean createWebSocketContainer() {
        ServletServerContainerFactoryBean container = new ServletServerContainerFactoryBean();
        // Ultra-conservative settings for WebSocket stability
        container.setMaxTextMessageBufferSize(64 * 1024); // 64KB - Ultra conservative
        container.setMaxBinaryMessageBufferSize(64 * 1024); // 64KB
        container.setMaxSessionIdleTimeout(600000L); // 10 minutes - Longer timeout
        container.setAsyncSendTimeout(60000L); // 60 seconds for processing
        return container;
    }
}
