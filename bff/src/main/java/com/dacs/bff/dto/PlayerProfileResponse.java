package com.dacs.bff.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record PlayerProfileResponse(
        String idUsuario,
        String username,
        String email,
        List<String> roles,
        UserStats stats
) {
}
