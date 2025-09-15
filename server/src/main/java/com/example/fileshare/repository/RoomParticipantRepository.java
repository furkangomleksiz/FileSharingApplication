package com.example.fileshare.repository;

import com.example.fileshare.entity.RoomParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RoomParticipantRepository extends JpaRepository<RoomParticipant, Long> {
    
    Optional<RoomParticipant> findByRoomIdAndUserId(Long roomId, Long userId);
    
    @Query("SELECT p FROM RoomParticipant p WHERE p.room.id = :roomId AND p.active = true")
    List<RoomParticipant> findActiveParticipantsByRoomId(Long roomId);
    
    @Query("SELECT p FROM RoomParticipant p WHERE p.user.id = :userId AND p.active = true")
    List<RoomParticipant> findActiveRoomsByUserId(Long userId);
    
    boolean existsByRoomIdAndUserId(Long roomId, Long userId);
}
