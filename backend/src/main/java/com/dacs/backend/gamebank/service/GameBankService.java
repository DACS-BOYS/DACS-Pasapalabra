package com.dacs.backend.gamebank.service;

import com.dacs.backend.gamebank.dto.GameBankDto;

public interface GameBankService {
    GameBankDto getCurrent();
    GameBankDto replace(GameBankDto dto);
    GameBankDto regenerate();
}
