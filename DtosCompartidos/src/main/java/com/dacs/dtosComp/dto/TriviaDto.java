package com.dacs.dtosComp.dto;
import java.util.List;
import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

/**
 * JSON de un alumno. Equivale a una {@code interface} TypeScript en Angular.
 *
 * <p>No es una tabla ni una entidad de Hibernate: el BFF todavía no persiste.
 * Spring (Jackson) convierte esta clase a JSON y al revés.
 *
 * <p>Getters y setters a mano (en {@code develop} a veces se usa Lombok).
 */
@AllArgsConstructor
public class TriviaDto{
		public TriviaDto(){
		}
		@Getter @Setter
		private int response_code;
		@Getter @Setter
		private List<PreguntaDto> results;
		
		public static class PreguntaDto{
			public PreguntaDto() {
			}
			@Getter @Setter
			private String type;
			@Getter @Setter
			private String difficulty;
			@Getter @Setter
			private String category;
			@Getter @Setter
			private String question;
			@Getter @Setter
			private @JsonProperty("correct_answer") String correctAnswer;
			@Getter @Setter
			private @JsonProperty("incorrect_answers") List<String> incorrectAnswers;
		}
	}

