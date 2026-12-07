package com.dacs.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients
public class DacsBackendApplication {

    public static void main(String[] args) {
        SpringApplication.run(DacsBackendApplication.class, args);
    }
}
