package com.example.fileshare.controller;

import com.example.fileshare.dto.room.*;
import com.example.fileshare.security.UserPrincipal;
import com.example.fileshare.service.RoomService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms")
@RequiredArgsConstructor
public class RoomController {
    
    private final RoomService roomService;
    
    @PostMapping
    public ResponseEntity<CreateRoomResponse> createRoom(
            @Valid @RequestBody CreateRoomRequest request,
            @AuthenticationPrincipal UserPrincipal user) {
        CreateRoomResponse response = roomService.createRoom(request, user.getId());
        return ResponseEntity.ok(response);
    }
    
    @PostMapping("/join")
    public ResponseEntity<JoinRoomResponse> joinRoom(
            @Valid @RequestBody JoinRoomRequest request,
            @AuthenticationPrincipal UserPrincipal user) {
        JoinRoomResponse response = roomService.joinRoom(request, user.getId());
        return ResponseEntity.ok(response);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<RoomInfoResponse> getRoomInfo(@PathVariable Long id) {
        RoomInfoResponse response = roomService.getRoomInfo(id);
        return ResponseEntity.ok(response);
    }
    
    @PostMapping("/{id}/leave")
    public ResponseEntity<Void> leaveRoom(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal user) {
        roomService.leaveRoom(id, user.getId());
        return ResponseEntity.ok().build();
    }
}
