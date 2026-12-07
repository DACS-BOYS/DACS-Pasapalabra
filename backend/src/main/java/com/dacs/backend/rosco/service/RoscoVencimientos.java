package com.dacs.backend.rosco.service;

import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component
@ConditionalOnProperty(name = "dacs.rosco.expiration.enabled", havingValue = "true", matchIfMissing = true)
public class RoscoVencimientos {
    private static final Logger log = LoggerFactory.getLogger(RoscoVencimientos.class);
    private final PartidaRoscoRepository repository;
    private final PartidaRoscoServiceImpl service;

    public RoscoVencimientos(PartidaRoscoRepository repository, PartidaRoscoServiceImpl service) {
        this.repository = repository;
        this.service = service;
    }

    @Scheduled(fixedDelay = 30000, initialDelay = 30000)
    public void procesar() {
        for (String id : repository.buscarActivasConPropietario()) {
            try {
                service.procesarVencimiento(id);
            } catch (RuntimeException ex) {
                log.error("No se pudo procesar el vencimiento de una partida de Rosco", ex);
            }
        }
    }

    @Configuration
    @EnableScheduling
    static class SchedulingConfiguration {}
}
