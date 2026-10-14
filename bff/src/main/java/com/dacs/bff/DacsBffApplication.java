package com.dacs.bff;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients
public class DacsBffApplication {

    public static void main(String[] args) {
        SpringApplication.run(DacsBffApplication.class, args);
    }
}
