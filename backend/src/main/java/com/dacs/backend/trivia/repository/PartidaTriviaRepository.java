package com.dacs.backend.trivia.repository;

import com.dacs.backend.trivia.model.PartidaTriviaEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PartidaTriviaRepository extends JpaRepository<PartidaTriviaEntity, String> {}
