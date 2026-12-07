package com.dacs.backend.player.service;

import com.dacs.backend.config.JugadorAutenticado;
import com.dacs.backend.player.model.PlayerIdentityEntity;
import com.dacs.backend.player.repository.PlayerIdentityRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class PlayerIdentityService {
    private final PlayerIdentityRepository repository;
    private final TransactionTemplate transaction;

    public PlayerIdentityService(PlayerIdentityRepository repository, PlatformTransactionManager manager) {
        this.repository = repository;
        this.transaction = new TransactionTemplate(manager);
        this.transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public PlayerIdentityEntity actualizar(String avatarSet) {
        String sub = JugadorAutenticado.subject();
        String username = JugadorAutenticado.username();
        try {
            return guardar(sub, username, avatarSet);
        } catch (DataIntegrityViolationException ex) {
            // A concurrent request may have inserted this user's first identity.
            if (!repository.existsById(sub)) throw ex;
            return guardar(sub, username, avatarSet);
        }
    }

    private PlayerIdentityEntity guardar(String sub, String username, String avatarSet) {
        return transaction.execute(status -> {
            PlayerIdentityEntity identity = repository.buscarConBloqueo(sub)
                    .orElseGet(() -> new PlayerIdentityEntity(sub));
            identity.setUsername(username);
            if (avatarSet != null) identity.setAvatarSet(avatarSet);
            else if (identity.getAvatarSet() == null) identity.setAvatarSet("set1");
            return repository.saveAndFlush(identity);
        });
    }
}
