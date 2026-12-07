package com.dacs.backend.rosco.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "partida_rosco")
public class PartidaRoscoEntity {
    @Id
    @Column(name = "id_partida", nullable = false, updatable = false, length = 36)
    private String idPartida;

    @Column(name = "id_usuario", updatable = false)
    private String idUsuario;

    @Column(name = "username")
    private String username;

    @Column(nullable = false)
    private int puntaje;

    @Column(name = "iniciada_en", nullable = false)
    private Instant iniciadaEn;

    @Column(name = "revelacion_iniciada_en")
    private Instant revelacionIniciadaEn;

    @Column(name = "duracion_segundos")
    private Integer duracionSegundos;

    @Column(name = "resultado_pendiente")
    private Boolean resultadoPendiente;

    @Column(name = "indice_actual", nullable = false)
    private int indiceActual;

    @Enumerated(EnumType.STRING)
    @Column(name = "estado_partida", nullable = false, length = 24)
    private EstadoPartida estadoPartida;

    @Enumerated(EnumType.STRING)
    @Column(name = "modalidad", nullable = false, length = 16)
    private ModalidadRosco modalidad;

    @Column(name = "pistas_usadas", nullable = false)
    private int pistasUsadas;

    @Column(name = "intentos", nullable = false)
    private int intentos;

    @Column(name = "palabras_correctas", nullable = false)
    private int palabrasCorrectas;

    @Column(name = "palabras_incorrectas", nullable = false)
    private int palabrasIncorrectas;

    @Column(name = "tiempo_acumulado_segundos", nullable = false)
    private long tiempoAcumuladoSegundos;

    @OneToMany(mappedBy = "partida", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orden ASC")
    private List<LetraRoscoEntity> letras = new ArrayList<>();

    protected PartidaRoscoEntity() {
    }

    public PartidaRoscoEntity(String idPartida, Instant iniciadaEn, EstadoPartida estadoPartida) {
        this.idPartida = idPartida;
        this.iniciadaEn = iniciadaEn;
        this.estadoPartida = estadoPartida;
        this.modalidad = ModalidadRosco.COMPLETO;
    }

    public void addLetra(LetraRoscoEntity letra) {
        letras.add(letra);
        letra.setPartida(this);
    }

    public String getIdPartida() {
        return idPartida;
    }

    public String getIdUsuario() { return idUsuario; }
    public String getUsername() { return username; }
    public void asignarJugador(String idUsuario, String username) {
        this.idUsuario = idUsuario;
        this.username = username;
    }

    public int getPuntaje() {
        return puntaje;
    }

    public void setPuntaje(int puntaje) {
        this.puntaje = puntaje;
    }

    public Instant getIniciadaEn() {
        return iniciadaEn;
    }

    public void setIniciadaEn(Instant iniciadaEn) {
        this.iniciadaEn = iniciadaEn;
    }

    public Instant getRevelacionIniciadaEn() {
        return revelacionIniciadaEn;
    }

    public void setRevelacionIniciadaEn(Instant revelacionIniciadaEn) {
        this.revelacionIniciadaEn = revelacionIniciadaEn;
    }

    public Integer getDuracionSegundos() {
        return duracionSegundos;
    }

    public void setDuracionSegundos(Integer duracionSegundos) {
        this.duracionSegundos = duracionSegundos;
    }

    public Boolean getResultadoPendiente() { return resultadoPendiente; }
    public void setResultadoPendiente(Boolean resultadoPendiente) { this.resultadoPendiente = resultadoPendiente; }

    public int getIndiceActual() {
        return indiceActual;
    }

    public void setIndiceActual(int indiceActual) {
        this.indiceActual = indiceActual;
    }

    public EstadoPartida getEstadoPartida() {
        return estadoPartida;
    }

    public void setEstadoPartida(EstadoPartida estadoPartida) {
        this.estadoPartida = estadoPartida;
    }

    public ModalidadRosco getModalidad() {
        return modalidad;
    }

    public void setModalidad(ModalidadRosco modalidad) {
        this.modalidad = modalidad;
    }

    public int getPistasUsadas() {
        return pistasUsadas;
    }

    public void setPistasUsadas(int pistasUsadas) {
        this.pistasUsadas = pistasUsadas;
    }

    public int getIntentos() {
        return intentos;
    }

    public void setIntentos(int intentos) {
        this.intentos = intentos;
    }

    public int getPalabrasCorrectas() {
        return palabrasCorrectas;
    }

    public void setPalabrasCorrectas(int palabrasCorrectas) {
        this.palabrasCorrectas = palabrasCorrectas;
    }

    public int getPalabrasIncorrectas() {
        return palabrasIncorrectas;
    }

    public void setPalabrasIncorrectas(int palabrasIncorrectas) {
        this.palabrasIncorrectas = palabrasIncorrectas;
    }

    public long getTiempoAcumuladoSegundos() {
        return tiempoAcumuladoSegundos;
    }

    public void setTiempoAcumuladoSegundos(long tiempoAcumuladoSegundos) {
        this.tiempoAcumuladoSegundos = tiempoAcumuladoSegundos;
    }

    public List<LetraRoscoEntity> getLetras() {
        return letras;
    }
}
