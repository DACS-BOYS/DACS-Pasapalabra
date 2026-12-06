package com.dacs.conector.exception.configuration;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import com.dacs.conector.exception.ExceptionResponse;

import feign.FeignException;

@RestControllerAdvice
public class DacsControllerAdvice {

	private static final String CODE_PREFIX = "conector";

	@ExceptionHandler(AccessDeniedException.class)
	public ResponseEntity<ExceptionResponse> accesoDenegado(AccessDeniedException ex) {
		return body(HttpStatus.FORBIDDEN, "No tiene el rol necesario");
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<ExceptionResponse> inesperado(Exception ex) {
		String descripcion = ex.getMessage() != null ? ex.getMessage() : "Error inesperado en el Conector";
		return body(HttpStatus.INTERNAL_SERVER_ERROR, descripcion);
	}

	@ExceptionHandler(FeignException.class)
	public ResponseEntity<ExceptionResponse> feign(FeignException ex) {
		HttpStatus status = HttpStatus.resolve(ex.status());
		if (status == null || ex.status() < 400) {
			status = HttpStatus.BAD_GATEWAY;
		}
		return body(status, "Error al consultar un servicio interno (" + status.value() + ")");
	}

	private ResponseEntity<ExceptionResponse> body(HttpStatus status, String description) {
		String code = CODE_PREFIX + "_" + status.value();
		ExceptionResponse json = new ExceptionResponse(status.value(), code, description);
		return ResponseEntity.status(status).body(json);
	}
}
