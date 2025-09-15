package com.example.fileshare.service;

import com.example.fileshare.dto.auth.LoginRequest;
import com.example.fileshare.dto.auth.LoginResponse;
import com.example.fileshare.dto.auth.RegisterRequest;
import com.example.fileshare.dto.auth.RegisterResponse;
import com.example.fileshare.entity.User;
import com.example.fileshare.exception.UserAlreadyExistsException;
import com.example.fileshare.exception.InvalidCredentialsException;
import com.example.fileshare.repository.UserRepository;
import com.example.fileshare.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class AuthService {
    
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    
    public RegisterResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new UserAlreadyExistsException("User with email " + request.getEmail() + " already exists");
        }
        
        User user = User.builder()
                .email(request.getEmail())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .build();
        
        user = userRepository.save(user);
        
        // Generate token for immediate login after registration
        String token = jwtUtil.generateToken(user.getId(), user.getEmail());
        
        log.info("User registered successfully: {}", request.getEmail());
        
        return RegisterResponse.builder()
                .accessToken(token)
                .user(RegisterResponse.UserDto.builder()
                        .id(user.getId())
                        .email(user.getEmail())
                        .build())
                .build();
    }
    
    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));
        
        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }
        
        String token = jwtUtil.generateToken(user.getId(), user.getEmail());
        
        log.info("User logged in successfully: {}", request.getEmail());
        
        return LoginResponse.builder()
                .accessToken(token)
                .user(LoginResponse.UserDto.builder()
                        .id(user.getId())
                        .email(user.getEmail())
                        .build())
                .build();
    }
}
