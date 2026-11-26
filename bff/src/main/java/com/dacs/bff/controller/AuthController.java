package com.dacs.bff.controller;

import com.dacs.bff.dto.AdminStatusResponse;
import com.dacs.bff.dto.UserProfileResponse;
import com.dacs.bff.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({"/bff/api", "/api", ""})
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @GetMapping("/auth/me")
    public ResponseEntity<UserProfileResponse> getMe(Authentication authentication) {
        UserProfileResponse response = authService.getUserProfile(authentication);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/admin/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<AdminStatusResponse> getAdminStatus() {
        AdminStatusResponse response = authService.getAdminStatus();
        return ResponseEntity.ok(response);
    }
}
