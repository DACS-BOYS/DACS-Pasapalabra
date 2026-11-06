package com.dacs.dtosComp.dto;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;
@AllArgsConstructor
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
