package com.dacs.bff.service.impl;

import com.dacs.bff.client.BackendRoscoClient;
import com.dacs.bff.dto.bank.GameBankResponse;
import com.dacs.bff.service.GameBankService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class GameBankServiceImpl implements GameBankService {

    private final BackendRoscoClient backendRoscoClient;

    @Override
    public GameBankResponse getCurrent() {
        return mapBackend(backendRoscoClient.getGameBanks());
    }

    @Override
    public GameBankResponse regenerate() {
        return mapBackend(backendRoscoClient.regenerateGameBanks());
    }

    private GameBankResponse mapBackend(BackendRoscoClient.GameBankDto dto) {
        if (dto == null) {
            return new GameBankResponse("LOCAL", "LOCAL", List.of(), List.of(), 0, 0,
                    "No se pudo acceder al banco persistido.");
        }
        return new GameBankResponse(
                dto.roscoSource(),
                dto.triviaSource(),
                dto.rosco() == null ? List.of() : dto.rosco().stream()
                        .map(item -> new GameBankResponse.RoscoBankEntry(
                                item.letra(), item.palabra(), item.definicion()))
                        .toList(),
                dto.trivia() == null ? List.of() : dto.trivia().stream()
                        .map(item -> new GameBankResponse.TriviaBankEntry(
                                item.idPregunta(),
                                item.categoria(),
                                item.dificultad(),
                                item.enunciado(),
                                item.opcionCorrecta(),
                                item.distractores()))
                        .toList(),
                dto.roscoChanged(),
                dto.triviaChanged(),
                dto.warning()
        );
    }
}
