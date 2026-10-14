package com.dacs.bff.service;

import com.dacs.bff.dto.AdminStatusResponse;
import com.dacs.bff.dto.UserProfileResponse;
import org.springframework.security.core.Authentication;

public interface AuthService {

    /**
     * Obtiene los datos del perfil y roles del usuario autenticado.
     *
     * @param authentication la información de autenticación del contexto de seguridad.
     * @return UserProfileResponse con nombre de usuario y lista de roles.
     */
    UserProfileResponse getUserProfile(Authentication authentication);

    /**
     * Retorna el estado operativo para usuarios con rol de administrador.
     *
     * @return AdminStatusResponse con estado y confirmación de acceso.
     */
    AdminStatusResponse getAdminStatus();
}
