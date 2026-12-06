package com.dacs.conector.service;

import org.springframework.stereotype.Service;

import com.dacs.conector.api.client.ApiRobohashClient;
import com.dacs.conector.exception.ConectorException;
import com.dacs.conector.exception.ErrorEnum;

@Service
public class RobohashServiceImp implements RobohashService {

    private final ApiRobohashClient apiRobohashClient;

    public RobohashServiceImp(ApiRobohashClient apiRobohashClient) {
        this.apiRobohashClient = apiRobohashClient;
    }

    @Override
    public byte[] obtenerAvatar(String text, String set, String bgset, String size) { 
        byte[] avatar = apiRobohashClient.profileImage(text, set, bgset, size);
        if (avatar == null) {
            throw new ConectorException(ErrorEnum.ERROR_API);
        }
        return avatar;
    }
}