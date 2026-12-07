package com.dacs.bff.service;

import com.dacs.bff.dto.PlayerProfileResponse;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.GrantedAuthority;

import java.util.Collection;

public interface PlayerProfileService {
    PlayerProfileResponse getProfile(Jwt jwt, Collection<? extends GrantedAuthority> authorities);
}
