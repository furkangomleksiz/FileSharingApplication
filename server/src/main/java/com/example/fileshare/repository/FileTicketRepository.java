package com.example.fileshare.repository;

import com.example.fileshare.entity.FileTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FileTicketRepository extends JpaRepository<FileTicket, Long> {
    
    @Query("SELECT f FROM FileTicket f WHERE f.room.id = :roomId ORDER BY f.createdAt DESC")
    List<FileTicket> findByRoomIdOrderByCreatedAtDesc(Long roomId);
    
    @Query("SELECT f FROM FileTicket f WHERE f.sender.id = :senderId ORDER BY f.createdAt DESC")
    List<FileTicket> findBySenderIdOrderByCreatedAtDesc(Long senderId);
    
    @Query("SELECT f FROM FileTicket f LEFT JOIN FETCH f.room LEFT JOIN FETCH f.sender WHERE f.id = :id")
    FileTicket findByIdWithDetails(Long id);
}
