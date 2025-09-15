package com.example.fileshare.repository;

import com.example.fileshare.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface RoomRepository extends JpaRepository<Room, Long> {
    
    Optional<Room> findByCode(String code);
    
    boolean existsByCode(String code);
    
    @Query("SELECT r FROM Room r LEFT JOIN FETCH r.owner LEFT JOIN FETCH r.participants p LEFT JOIN FETCH p.user WHERE r.id = :id")
    Optional<Room> findByIdWithDetails(Long id);
    
    @Query("SELECT r FROM Room r LEFT JOIN FETCH r.owner LEFT JOIN FETCH r.participants p LEFT JOIN FETCH p.user WHERE r.code = :code")
    Optional<Room> findByCodeWithDetails(String code);
}
