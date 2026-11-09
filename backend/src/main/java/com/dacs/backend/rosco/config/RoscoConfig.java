package com.dacs.backend.rosco.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class RoscoConfig {
    @Bean
    public Clock roscoClock() {
        return Clock.systemUTC();
    }
}
