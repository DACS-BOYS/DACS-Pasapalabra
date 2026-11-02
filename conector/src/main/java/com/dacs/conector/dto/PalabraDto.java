package com.dacs.conector.dto;
import lombok.Getter;
import lombok.Setter;

public class PalabraDto {
	public PalabraDto() {
		
	}
	@Getter @Setter
	private String word;
	@Getter @Setter
	private String definition;
	@Getter @Setter
	private String pronunciation;
}
