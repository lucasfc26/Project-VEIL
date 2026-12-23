import { Injectable } from '@nestjs/common';
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from 'prom-client';

/** Números para o Prometheus. Os que descrevem o momento são lidos na hora da coleta, em `MetricsController`. */
@Injectable()
export class Metrics {
  readonly registry = new Registry();
  private readonly shared = { registers: [this.registry] };

  readonly tick = new Histogram({
    ...this.shared,
    name: 'veil_tick_duration_seconds',
    help: 'Tempo para simular um passo de todas as salas',
    buckets: [0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.033, 0.05, 0.1],
  });
  readonly ticksDropped = new Counter({ ...this.shared, name: 'veil_ticks_dropped_total', help: 'Vezes em que a simulação atrasou e passos foram descartados' });
  readonly simulationErrors = new Counter({ ...this.shared, name: 'veil_simulation_errors_total', help: 'Falhas ao simular uma sala' });
  readonly matches = new Counter({ ...this.shared, name: 'veil_matches_total', help: 'Partidas encerradas', labelNames: ['players', 'winner', 'reason'] });
  readonly matchesUnsaved = new Counter({ ...this.shared, name: 'veil_matches_unsaved_total', help: 'Partidas que não puderam ser gravadas no banco' });
  readonly refused = new Counter({ ...this.shared, name: 'veil_refused_total', help: 'Conexões e comandos recusados por limite', labelNames: ['limit'] });

  readonly rooms = new Gauge({ ...this.shared, name: 'veil_rooms', help: 'Salas abertas' });
  readonly roomsMax = new Gauge({ ...this.shared, name: 'veil_rooms_max', help: 'Limite de salas' });
  readonly matchesRunning = new Gauge({ ...this.shared, name: 'veil_matches_running', help: 'Partidas em andamento' });
  readonly players = new Gauge({ ...this.shared, name: 'veil_players', help: 'Jogadores conectados em salas' });
  readonly databaseUp = new Gauge({ ...this.shared, name: 'veil_database_up', help: '1 com o banco respondendo, 0 sem resposta. Ausente quando o servidor roda sem banco' });

  constructor() {
    collectDefaultMetrics({ register: this.registry });
  }
}
