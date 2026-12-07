package com.dacs.backend.player.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "player_identity")
public class PlayerIdentityEntity {
    @Id
    @Column(name = "id_usuario", nullable = false)
    private String idUsuario;
    private String username;
    @Column(name = "avatar_set")
    private String avatarSet;

    protected PlayerIdentityEntity() {}
    public PlayerIdentityEntity(String idUsuario) { this.idUsuario = idUsuario; }
    public String getIdUsuario() { return idUsuario; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getAvatarSet() { return avatarSet; }
    public void setAvatarSet(String avatarSet) { this.avatarSet = avatarSet; }
}
