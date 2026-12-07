package com.dacs.bff.controller;

import com.dacs.bff.client.BackendPlayerProfileClient;
import com.dacs.bff.exception.ResourceNotFoundException;
import com.dacs.bff.exception.UpstreamServiceException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PlayerProfileControllerTest {

        @Autowired
        private MockMvc mockMvc;

        @MockBean
        private BackendPlayerProfileClient backendPlayerProfileClient;

        @MockBean
        private JwtDecoder jwtDecoder;

        @BeforeEach
        void setUp() {
                when(backendPlayerProfileClient.getStats("kc-sub-123"))
                                .thenReturn(new BackendPlayerProfileClient.BackendUserStatsResponse(14, 9, 1540, 3,
                                                12, true));
        }

        @Test
        void anonymousRequestIsUnauthorized() throws Exception {
                mockMvc.perform(get("/bff/api/player/profile"))
                                .andExpect(status().isUnauthorized());
        }

        @Test
        void userReceivesProfileDerivedFromJwtAndPersistedStats() throws Exception {
                when(backendPlayerProfileClient.getIdentity())
                                .thenReturn(new BackendPlayerProfileClient.IdentityResponse("player-one", "set3"));
                mockMvc.perform(get("/bff/api/player/profile")
                                .param("idUsuario", "attacker-controlled-id")
                                .with(jwt()
                                                .jwt(token -> token
                                                                .subject("kc-sub-123")
                                                                .claim("preferred_username", "player-one")
                                                                .claim("email", "player@example.test"))
                                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.idUsuario").value("kc-sub-123"))
                                .andExpect(jsonPath("$.username").value("player-one"))
                                .andExpect(jsonPath("$.avatarSet").value("set3"))
                                .andExpect(jsonPath("$.email").value("player@example.test"))
                                .andExpect(jsonPath("$.roles[0]").value("ROLE_USER"))
                                .andExpect(jsonPath("$.stats.partidasJugadas").value(14))
                                .andExpect(jsonPath("$.stats.partidasGanadas").value(9))
                                .andExpect(jsonPath("$.stats.puntajeAcumulado").value(1540))
                                .andExpect(jsonPath("$.stats.posicionRankingSemanal").value(3))
                                .andExpect(jsonPath("$.stats.posicionRankingGlobal").value(12))
                                .andExpect(jsonPath("$.stats.historicoEstimado").value(true));

                verify(backendPlayerProfileClient).getStats("kc-sub-123");
        }

        @Test
        void avatarSeGuardaSoloParaElJwtAutenticado() throws Exception {
                var request = new BackendPlayerProfileClient.AvatarRequest("set2");
                when(backendPlayerProfileClient.setAvatar(request))
                                .thenReturn(new BackendPlayerProfileClient.IdentityResponse("player-one", "set2"));
                mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/player/avatar")
                                .contentType(MediaType.APPLICATION_JSON).content("{\"avatarSet\":\"set2\"}"))
                                .andExpect(status().isUnauthorized());
                mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/player/avatar")
                                .with(userJwt()).contentType(MediaType.APPLICATION_JSON)
                                .content("{\"avatarSet\":\"set2\",\"idUsuario\":\"otro\"}"))
                                .andExpect(status().isOk()).andExpect(jsonPath("$.avatarSet").value("set2"));
                verify(backendPlayerProfileClient).setAvatar(request);
        }

        @Test
        void adminCanReceiveProfile() throws Exception {
                mockMvc.perform(get("/api/player/profile")
                                .with(jwt()
                                                .jwt(token -> token
                                                                .subject("kc-sub-123")
                                                                .claim("preferred_username", "admin"))
                                                .authorities(new SimpleGrantedAuthority("ROLE_ADMIN")))
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.roles[0]").value("ROLE_ADMIN"));
        }

        @Test
        void authenticatedCallerWithoutAllowedRoleIsForbidden() throws Exception {
                mockMvc.perform(get("/bff/api/player/profile")
                                .with(jwt()
                                                .jwt(token -> token
                                                                .subject("kc-sub-123")
                                                                .claim("preferred_username", "no-role"))
                                                .authorities(new SimpleGrantedAuthority("SCOPE_openid"))))
                                .andExpect(status().isForbidden());
        }

        @Test
        void backendNotFoundPropagatesAsPublicNotFound() throws Exception {
                when(backendPlayerProfileClient.getStats("kc-sub-123"))
                                .thenThrow(new ResourceNotFoundException("profile absent"));

                mockMvc.perform(get("/bff/api/player/profile")
                                .with(userJwt()))
                                .andExpect(status().isNotFound())
                                .andExpect(jsonPath("$.status").value(404));
        }

        @Test
        void backendFailureMapsToBadGateway() throws Exception {
                when(backendPlayerProfileClient.getStats("kc-sub-123"))
                                .thenThrow(new UpstreamServiceException("backend unavailable"));

                mockMvc.perform(get("/bff/api/player/profile")
                                .with(userJwt()))
                                .andExpect(status().isBadGateway())
                                .andExpect(jsonPath("$.status").value(502));
        }

        private org.springframework.test.web.servlet.request.RequestPostProcessor userJwt() {
                return jwt()
                                .jwt(token -> token
                                                .subject("kc-sub-123")
                                                .claim("preferred_username", "player-one"))
                                .authorities(new SimpleGrantedAuthority("ROLE_USER"));
        }
}
