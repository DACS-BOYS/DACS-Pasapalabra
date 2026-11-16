package com.dacs.conector;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Punto de entrada. Al correr {@code main}, Spring:
 * <ul>
 * <li>levanta Tomcat en el puerto del YAML (9001);</li>
 * <li>busca clases con {@code @RestController} y publica sus URLs.</li>
 * </ul>
 *
 * <p>
 * Feign habla con los otros microservicios. Keycloak firma el access token;
 * este proceso solo lo valida.
 */
@SpringBootApplication
@EnableFeignClients
@EnableScheduling
public class ConectorApplication {

	public static void main(String[] args) {
		SpringApplication.run(ConectorApplication.class, args);
	}
}
