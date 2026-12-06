package com.dacs.bff.service;

import com.dacs.bff.dto.bank.GameBankResponse;

public interface GameBankService {
    GameBankResponse getCurrent();
    GameBankResponse regenerate();
}
