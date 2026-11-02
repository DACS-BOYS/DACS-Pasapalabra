package com.dacs.conector.dto;

import java.util.List;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.Setter;

public class TriviaDto {
	public TriviaDto() {
	}

	@Getter
	@Setter
	private int response_code;
	@Getter
	@Setter
	private List<PreguntaDto> results;

	public static class PreguntaDto {
		public PreguntaDto() {
		}

		@Getter
		@Setter
		private String type;
		@Getter
		@Setter
		private String difficulty;
		@Getter
		@Setter
		private String category;
		@Getter
		@Setter
		private String question;
		@Getter
		@Setter
		private @JsonProperty("correct_answer") String correctAnswer;
		@Getter
		@Setter
		private @JsonProperty("incorrect_answers") List<String> incorrectAnswers;
	}
}
