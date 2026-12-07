import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PENDING_GAME_CLOSE_SUBJECT,
  PendingGameCloseService,
} from './pending-game-close.service';

const STORAGE_KEY = 'dacs.pending-game-closures';

async function settlePromises(): Promise<void> {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve();
}

describe('PendingGameCloseService', () => {
  let service: PendingGameCloseService;
  let http: HttpTestingController;

  function configureService(getSubject: () => string | null = () => 'test-user'): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PENDING_GAME_CLOSE_SUBJECT, useValue: getSubject },
      ],
    });
    service = TestBed.inject(PendingGameCloseService);
    http = TestBed.inject(HttpTestingController);
  }

  beforeEach(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    configureService();
  });

  afterEach(() => {
    http.verify();
    sessionStorage.removeItem(STORAGE_KEY);
    TestBed.resetTestingModule();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('retains failed closes across service recreation and clears them only after a terminal acknowledgement', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.resetTestingModule();
    let subject = 'user-a';
    configureService(() => subject);
    service.solicitarCierre('rosco', 'rosco-1');
    const firstAttempt = http.expectOne('/api/game/rosco/rosco-1/finish');
    expect(firstAttempt.request.method).toBe('POST');
    firstAttempt.error(new ProgressEvent('error'));
    await settlePromises();
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      { mode: 'rosco', id: 'rosco-1', subject: 'user-a' },
    ]);

    TestBed.resetTestingModule();
    subject = 'user-b';
    configureService(() => subject);
    service.retryPending();
    http.expectNone('/api/game/rosco/rosco-1/finish');
    subject = 'user-a';
    service.retryPending();
    const retry = http.expectOne('/api/game/rosco/rosco-1/finish');
    retry.flush({ estadoPartida: 'FINALIZADA' });
    await settlePromises();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('does not discard a 2xx response that does not confirm a terminal state', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    service.solicitarCierre('trivia', 'trivia-1');
    http.expectOne('/api/game/trivia/trivia-1/finalizar')
      .flush({ estadoPartida: 'EN_PROGRESO' });
    await settlePromises();

    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      { mode: 'trivia', id: 'trivia-1', subject: 'test-user' },
    ]);
    expect(logError).toHaveBeenCalled();
  });

  it('does not send a legacy close without an owner sub under the current identity', () => {
    TestBed.resetTestingModule();
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([
      { mode: 'rosco', id: 'legacy-game' },
    ]));
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    configureService(() => 'current-user');

    service.retryPending();

    http.expectNone('/api/game/rosco/legacy-game/finish');
    expect(logError).toHaveBeenCalledWith(
      'Se omite el cierre pendiente de rosco: falta el sub propietario.',
    );
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('bounds automatic retries and starts a fresh retry cycle after reconnection', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const url = '/api/game/trivia/trivia-1/finalizar';
    service.solicitarCierre('trivia', 'trivia-1');

    http.expectOne(url).error(new ProgressEvent('error'));
    await settlePromises();
    await vi.advanceTimersByTimeAsync(1_000);
    http.expectOne(url).error(new ProgressEvent('error'));
    await settlePromises();
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne(url).error(new ProgressEvent('error'));
    await settlePromises();
    await vi.advanceTimersByTimeAsync(10_000);
    http.expectNone(url);
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull();

    window.dispatchEvent(new Event('online'));
    http.expectOne(url).flush({ estadoPartida: 'ABANDONADA' });
    await settlePromises();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
