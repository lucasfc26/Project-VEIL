import { ENVIRONMENT } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { Environment } from './environment.js';

const soonest = (): Environment => new Environment(() => 0);
const { min } = ENVIRONMENT.intervalMs;

describe('eventos ambientais', () => {
  it('conta só o tempo de circulação livre', () => {
    const environment = soonest();
    environment.advance(0, true);
    environment.advance(min - 1, true);
    environment.advance(min + 60_000, false);
    expect(environment.event).toBeNull();
    environment.advance(min + 60_001, true);
    expect(environment.event).toBe('POWER_OUTAGE');
  });

  it('acaba sozinho e sorteia um novo intervalo', () => {
    const environment = soonest();
    environment.set('SECURITY_ALERT', 1000);
    const end = 1000 + ENVIRONMENT.durationMs.SECURITY_ALERT;
    environment.advance(end - 1, false);
    expect(environment.state(end - 1)).toEqual({ event: 'SECURITY_ALERT', remainingMs: 1 });
    environment.advance(end, false);
    expect(environment.state(end)).toEqual({ event: null, remainingMs: 0 });
    environment.advance(end + min - 1, true);
    expect(environment.event).toBeNull();
  });

  it('nunca sorteia o gerador reserva e avisa cada mudança uma vez', () => {
    expect(ENVIRONMENT.spontaneous).not.toContain('BACKUP_GENERATOR');
    const environment = soonest();
    expect(environment.takeChange()).toBe(false);
    environment.set('VENTILATION_FAILURE', 0);
    expect([environment.takeChange(), environment.takeChange()]).toEqual([true, false]);
  });
});
