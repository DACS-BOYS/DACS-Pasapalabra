package com.dacs.backend.ranking;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.player.model.ResultadoPartidaEntity;
import com.dacs.backend.player.repository.ResultadoPartidaRepository;
import com.dacs.backend.player.repository.PlayerIdentityRepository;
import com.dacs.backend.player.repository.PlayerProfileStatsRepository;
import com.dacs.backend.player.service.PlayerIdentityService;
import com.dacs.backend.player.service.HistoricoResultados;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.HashSet;

@RestController
@RequestMapping("/ranking")
public class RankingController {
    private final ResultadoPartidaRepository resultados;
    private final Clock clock;
    private final PlayerIdentityRepository identities;
    private final PlayerIdentityService identityService;
    private final PlayerProfileStatsRepository profiles;

    public RankingController(ResultadoPartidaRepository resultados, Clock clock, PlayerIdentityRepository identities,
            PlayerIdentityService identityService, PlayerProfileStatsRepository profiles) {
        this.resultados = resultados;
        this.clock = clock;
        this.identities = identities;
        this.identityService = identityService;
        this.profiles = profiles;
    }

    public record RankingEntry(int posicion, String idUsuario, String username, String avatarUrl,
            String avatarSet, String modoJuego, long puntaje, long aciertos, long totalPreguntas,
            Instant fechaRegistro, boolean historicoEstimado) {}
    public record RankingResponse(String periodo, String modoJuego, int totalJugadores,
            List<RankingEntry> topJugadores, RankingEntry posicionUsuarioActual, boolean historicoEstimado) {}

    private static class Acumulado {
        long puntaje;
        long aciertos;
        long total;
        Instant ultima;
        boolean estimado;
    }

    @GetMapping("/top")
    public RankingResponse top(@RequestParam(defaultValue = "GLOBAL") String periodo,
            @RequestParam(defaultValue = "TODOS") String modo,
            @RequestParam(defaultValue = "10") int limit, JwtAuthenticationToken authentication) {
        periodo = periodo.toUpperCase(Locale.ROOT);
        modo = modo.toUpperCase(Locale.ROOT);
        if (!List.of("GLOBAL", "SEMANAL").contains(periodo)
                || !List.of("TODOS", "ROSCO", "TRIVIA").contains(modo)
                || limit < 1 || limit > 100) {
            throw new InvalidDataException("Filtros de ranking inválidos");
        }
        identityService.actualizar(null);
        Instant ahora = clock.instant();
        Instant desde = ahora.minus(7, ChronoUnit.DAYS);
        Map<String, Acumulado> acumulados = new HashMap<>();
        var perfilesConHistorico = new HashSet<String>();
        boolean globalTodos = "GLOBAL".equals(periodo) && "TODOS".equals(modo);
        if (globalTodos) {
            for (var profile : profiles.findAll()) {
                if (!HistoricoResultados.tieneAcumulado(profile)) continue;
                perfilesConHistorico.add(profile.getIdUsuario());
                acumulados.computeIfAbsent(profile.getIdUsuario(), ignored -> new Acumulado())
                        .puntaje += profile.getPuntajeAcumulado();
            }
        }
        var periodoResultados = "SEMANAL".equals(periodo)
                ? resultados.findByJugadaEnBetween(desde, ahora)
                : resultados.findByJugadaEnLessThanEqual(ahora);
        for (ResultadoPartidaEntity r : periodoResultados) {
            if (!"TODOS".equals(modo) && !r.getModoJuego().name().equals(modo)) continue;
            Acumulado a = acumulados.computeIfAbsent(r.getIdUsuario(), ignored -> new Acumulado());
            boolean tieneAcumulado = globalTodos && perfilesConHistorico.contains(r.getIdUsuario());
            if (HistoricoResultados.incluir(r, tieneAcumulado)) a.puntaje += r.getPuntaje();
            else a.estimado = true;
            a.aciertos += r.getAciertos();
            a.total += r.getTotalPreguntas();
            if (a.ultima == null || r.getJugadaEn().isAfter(a.ultima)) a.ultima = r.getJugadaEn();
        }
        var ordenados = new ArrayList<>(acumulados.entrySet());
        ordenados.sort(Comparator.<Map.Entry<String, Acumulado>>comparingLong(e -> e.getValue().puntaje)
                .reversed().thenComparing(Map.Entry::getKey));
        List<RankingEntry> top = new ArrayList<>();
        RankingEntry actual = null;
        var perfiles = new HashMap<String, com.dacs.backend.player.model.PlayerIdentityEntity>();
        identities.findAllById(acumulados.keySet()).forEach(p -> perfiles.put(p.getIdUsuario(), p));
        for (int i = 0; i < ordenados.size(); i++) {
            var e = ordenados.get(i);
            var a = e.getValue();
            var perfil = perfiles.get(e.getKey());
            String nombre = e.getKey().equals(authentication.getToken().getSubject())
                    ? authentication.getToken().getClaimAsString("preferred_username")
                    : perfil == null ? null : perfil.getUsername();
            if (nombre != null && nombre.isBlank()) nombre = null;
            String set = perfil == null ? null : perfil.getAvatarSet();
            String avatar = nombre == null || set == null ? null : "https://robohash.dark-gaming.com/"
                    + URLEncoder.encode(nombre, StandardCharsets.UTF_8).replace("+", "%20") + "?set=" + set;
            var entry = new RankingEntry(i + 1, e.getKey(), nombre, avatar,
                    set, modo, a.puntaje, a.aciertos, a.total, a.ultima, a.estimado);
            if (i < limit) top.add(entry);
            if (e.getKey().equals(authentication.getToken().getSubject())) actual = entry;
        }
        return new RankingResponse(periodo, modo, ordenados.size(), top, actual,
                acumulados.values().stream().anyMatch(a -> a.estimado));
    }
}
