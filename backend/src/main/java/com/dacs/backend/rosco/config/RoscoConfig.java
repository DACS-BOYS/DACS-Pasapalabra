package com.dacs.backend.rosco.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.web.client.RestTemplate;

import java.time.Clock;

@Configuration
public class RoscoConfig {
    @Bean
    public RestTemplate roscoRestTemplate(RestTemplateBuilder builder) {
        return builder.build();
    }

    @Bean
    public Clock roscoClock() {
        return Clock.systemUTC();
    }
}
