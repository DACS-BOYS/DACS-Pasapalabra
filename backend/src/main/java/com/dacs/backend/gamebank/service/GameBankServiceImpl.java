package com.dacs.backend.gamebank.service;

import com.dacs.backend.gamebank.dto.GameBankDto;
import com.dacs.backend.gamebank.client.ConectorBankClient;
import com.dacs.backend.gamebank.model.RoscoBankEntity;
import com.dacs.backend.gamebank.model.TriviaBankEntity;
import com.dacs.backend.gamebank.repository.RoscoBankRepository;
import com.dacs.backend.gamebank.repository.TriviaBankRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;

@Service
@Transactional
public class GameBankServiceImpl implements GameBankService {
    private final RoscoBankRepository roscoRepository;
    private final TriviaBankRepository triviaRepository;
    private final ConectorBankClient conectorBankClient;
    private final ObjectMapper objectMapper;
    private volatile int lastRoscoChanged;
    private volatile int lastTriviaChanged;
    private volatile String lastWarning;
    private volatile String roscoFetchWarning;
    private volatile String triviaFetchWarning;

    public GameBankServiceImpl(
            RoscoBankRepository roscoRepository,
            TriviaBankRepository triviaRepository,
            ConectorBankClient conectorBankClient,
            ObjectMapper objectMapper) {
        this.roscoRepository = roscoRepository;
        this.triviaRepository = triviaRepository;
        this.conectorBankClient = conectorBankClient;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional(readOnly = true)
    public GameBankDto getCurrent() {
        List<GameBankDto.RoscoEntry> rosco = roscoRepository.findAll().stream()
                .map(item -> new GameBankDto.RoscoEntry(
                        item.getLetra(),
                        item.getPalabra(),
                        item.getDefinicion()))
                .toList();
        List<GameBankDto.TriviaEntry> trivia = triviaRepository.findAll().stream()
                .map(item -> new GameBankDto.TriviaEntry(
                        item.getIdPregunta(),
                        item.getCategoria(),
                        item.getDificultad(),
                        item.getEnunciado(),
                        item.getOpcionCorrecta(),
                        item.getDistractores()))
                .toList();

        String roscoSource = roscoRepository.findAll().stream()
                .map(RoscoBankEntity::getFuente)
                .findFirst()
                .orElse("LOCAL");
        String triviaSource = triviaRepository.findAll().stream()
                .map(TriviaBankEntity::getFuente)
                .findFirst()
                .orElse("LOCAL");
        return new GameBankDto(
                roscoSource,
                triviaSource,
                rosco,
                trivia,
                lastRoscoChanged,
                lastTriviaChanged,
                lastWarning);
    }

    @Override
    public GameBankDto replace(GameBankDto dto) {
        GameBankDto previous = getCurrent();
        lastRoscoChanged = dto.roscoChanged() != 0
                ? dto.roscoChanged()
                : countRoscoDifferences(previous.rosco(), dto.rosco());
        lastTriviaChanged = dto.triviaChanged() != 0
                ? dto.triviaChanged()
                : countTriviaDifferences(previous.trivia(), dto.trivia());
        lastWarning = dto.warning();
        roscoRepository.deleteAll();
        triviaRepository.deleteAll();

        for (var entry : dto.rosco()) {
            roscoRepository.save(new RoscoBankEntity(
                    entry.letra(),
                    entry.palabra(),
                    entry.definicion(),
                    dto.roscoSource()));
        }
        for (var entry : dto.trivia()) {
            triviaRepository.save(new TriviaBankEntity(
                    entry.idPregunta(),
                    entry.categoria(),
                    entry.dificultad(),
                    entry.enunciado(),
                    entry.opcionCorrecta(),
                    entry.distractores(),
                    dto.triviaSource()));
        }
        return getCurrent();
    }

    @Override
    public GameBankDto regenerate() {
        roscoFetchWarning = null;
        triviaFetchWarning = null;
        List<GameBankDto.RoscoEntry> rosco = loadRoscoBank();
        List<GameBankDto.TriviaEntry> trivia = loadTriviaBank();
        String roscoSource = rosco.size() >= 23 ? "API" :
                (rosco.size() >= 12 ? "MIXTA" : "LOCAL");
        String triviaSource = trivia.size() >= 5 ? "API" : "LOCAL";

        if (rosco.isEmpty() && trivia.isEmpty()) {
            return getCurrent();
        }
        GameBankDto previous = getCurrent();
        int roscoChanged = countRoscoDifferences(previous.rosco(), rosco);
        int triviaChanged = countTriviaDifferences(previous.trivia(), trivia);
        String warning = joinWarnings();

        if (rosco.isEmpty()) rosco = previous.rosco();
        if (trivia.isEmpty()) trivia = previous.trivia();
        return replace(new GameBankDto(
                roscoSource,
                triviaSource,
                rosco,
                trivia,
                roscoChanged,
                triviaChanged,
                warning));
    }

    private List<GameBankDto.RoscoEntry> loadRoscoBank() {
        try {
            JsonNode root = objectMapper.readTree(conectorBankClient.obtenerPalabras());
            if (!root.isArray()) {
                roscoFetchWarning = "Rosco: el conector no devolvió una lista válida.";
                return List.of();
            }

            List<GameBankDto.RoscoEntry> entries = new ArrayList<>();
            for (JsonNode item : root) {
                String word = text(item, "word").trim();
                String definition = decodeHtml(text(item, "definition").trim());
                if (word.isBlank() || definition.isBlank()) continue;
                char letter = Character.toUpperCase(word.charAt(0));
                if (letter >= 'A' && letter <= 'Z') {
                    entries.add(new GameBankDto.RoscoEntry(
                            String.valueOf(letter),
                            word.toUpperCase(Locale.ROOT),
                            definition));
                }
            }

            LinkedHashSet<String> seen = new LinkedHashSet<>();
            return entries.stream()
                    .filter(entry -> seen.add(entry.letra()))
                    .toList();
        } catch (Exception exception) {
            roscoFetchWarning = "Rosco: la API de palabras no respondió o fue limitada (HTTP 429). " +
                    "El banco persistido se conserva.";
            return List.of();
        }
    }

    private List<GameBankDto.TriviaEntry> loadTriviaBank() {
        try {
            JsonNode root = objectMapper.readTree(conectorBankClient.obtenerTrivia(10, "multiple"));
            int responseCode = root.path("response_code").asInt(-1);
            if (responseCode != 0) {
                triviaFetchWarning = "Trivia: OpenTDB respondió con response_code=" + responseCode +
                        "; no se encontraron 10 preguntas válidas.";
                return List.of();
            }
            JsonNode results = root.path("results");
            if (!results.isArray()) {
                triviaFetchWarning = "Trivia: OpenTDB no devolvió el campo results.";
                return List.of();
            }

            List<GameBankDto.TriviaEntry> entries = new ArrayList<>();
            int index = 1;
            for (JsonNode item : results) {
                String question = decodeHtml(text(item, "question"));
                String correct = decodeHtml(text(item, "correct_answer"));
                JsonNode incorrect = item.path("incorrect_answers");
                if (question.isBlank() || correct.isBlank() || !incorrect.isArray()) continue;

                List<String> distractors = new ArrayList<>();
                for (JsonNode answer : incorrect) {
                    String value = decodeHtml(answer.asText(""));
                    if (!value.isBlank() && !value.equalsIgnoreCase(correct)) distractors.add(value);
                    if (distractors.size() == 3) break;
                }
                if (distractors.size() != 3) continue;

                entries.add(new GameBankDto.TriviaEntry(
                        "API-" + index++,
                        mapCategory(text(item, "category")),
                        mapDifficulty(text(item, "difficulty")),
                        question,
                        correct,
                        distractors));
            }
            return entries;
        } catch (Exception exception) {
            triviaFetchWarning = "Trivia: no se pudo acceder a OpenTDB o la respuesta no fue válida.";
            return List.of();
        }
    }

    private String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null ? "" : value.asText("");
    }

    private String mapCategory(String category) {
        String normalized = Normalizer.normalize(category, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toUpperCase(Locale.ROOT);
        if (normalized.contains("SCIENCE")) return "CIENCIA";
        if (normalized.contains("HISTORY")) return "HISTORIA";
        if (normalized.contains("ENTERTAINMENT") || normalized.contains("FILM") || normalized.contains("MUSIC")) return "ENTRETENIMIENTO";
        if (normalized.contains("GEOGRAPHY")) return "GEOGRAFIA";
        return "CULTURA_GENERAL";
    }

    private String mapDifficulty(String difficulty) {
        return switch (difficulty.toLowerCase(Locale.ROOT)) {
            case "easy" -> "FACIL";
            case "medium" -> "MEDIA";
            default -> "DIFICIL";
        };
    }

    private String decodeHtml(String value) {
        return value
                .replace("&quot;", "\"")
                .replace("&#039;", "'")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">");
    }

    private String joinWarnings() {
        if (roscoFetchWarning == null && triviaFetchWarning == null) return null;
        if (roscoFetchWarning == null) return triviaFetchWarning;
        if (triviaFetchWarning == null) return roscoFetchWarning;
        return roscoFetchWarning + " " + triviaFetchWarning;
    }

    private int countRoscoDifferences(
            List<GameBankDto.RoscoEntry> previous,
            List<GameBankDto.RoscoEntry> current) {
        return (int) current.stream()
                .filter(item -> previous.stream().noneMatch(old ->
                        old.letra().equals(item.letra())
                                && old.palabra().equals(item.palabra())))
                .count();
    }

    private int countTriviaDifferences(
            List<GameBankDto.TriviaEntry> previous,
            List<GameBankDto.TriviaEntry> current) {
        return (int) current.stream()
                .filter(item -> previous.stream().noneMatch(old ->
                        old.idPregunta().equals(item.idPregunta())
                                && old.enunciado().equals(item.enunciado())))
                .count();
    }

}
