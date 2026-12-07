package com.dacs.bff.service.impl;

import com.dacs.bff.client.BackendPlayerProfileClient;
import com.dacs.bff.dto.PlayerProfileResponse;
import com.dacs.bff.dto.UserStats;
import com.dacs.bff.exception.ResourceNotFoundException;
import com.dacs.bff.exception.UpstreamServiceException;
import com.dacs.bff.service.PlayerProfileService;
import feign.FeignException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PlayerProfileServiceImpl implements PlayerProfileService {

    private final BackendPlayerProfileClient backendPlayerProfileClient;

    @Override
    public PlayerProfileResponse getProfile(Jwt jwt, Collection<? extends GrantedAuthority> authorities) {
        BackendPlayerProfileClient.BackendUserStatsResponse backendStats;
        BackendPlayerProfileClient.IdentityResponse identity;
        try {
            backendStats = backendPlayerProfileClient.getStats(jwt.getSubject());
            identity = backendPlayerProfileClient.getIdentity();
        } catch (ResourceNotFoundException ex) {
            throw ex;
        } catch (UpstreamServiceException ex) {
            throw ex;
        } catch (FeignException ex) {
            throw new UpstreamServiceException("Error comunicándose con el microservicio interno");
        }

        List<String> roles = authorities.stream()
                .map(GrantedAuthority::getAuthority)
                .toList();
        UserStats stats = new UserStats(
                backendStats.partidasJugadas(),
                backendStats.partidasGanadas(),
                backendStats.puntajeAcumulado(),
                backendStats.posicionRankingSemanal(),
                backendStats.posicionRankingGlobal(),
                backendStats.historicoEstimado());

        return new PlayerProfileResponse(
                jwt.getSubject(),
                jwt.getClaimAsString("preferred_username"),
                jwt.getClaimAsString("email"),
                roles,
                stats,
                identity == null ? null : identity.avatarSet());
    }
}
