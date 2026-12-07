package com.dacs.backend.gamebank.repository;

import com.dacs.backend.gamebank.model.RoscoBankEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoscoBankRepository extends JpaRepository<RoscoBankEntity, String> {}
