package com.dacs.backend.trivia.repository;

import com.dacs.backend.trivia.model.TriviaBankEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TriviaBankRepository extends JpaRepository<TriviaBankEntity, String> {
}
