package com.dacs.backend.gamebank.repository;

import com.dacs.backend.gamebank.model.TriviaBankEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TriviaBankRepository extends JpaRepository<TriviaBankEntity, String> {}
