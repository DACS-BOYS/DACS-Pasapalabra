package com.dacs.backend.rosco;

import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "rosco.words.api-url=")
@AutoConfigureMockMvc
class RoscoWordsApiMissingUrlTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PartidaRoscoRepository repository;

    @BeforeEach
    void limpiarPartidas() {
        repository.deleteAll();
    }

    @Test
    void urlNoConfiguradaResponde502ExplicitoYNoPersiste() throws Exception {
        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error").value("Bad Gateway"))
                .andExpect(jsonPath("$.message").value(
                        "La URL de la API de palabras del rosco no está configurada"));

        assertEquals(0L, repository.count());
    }
}
