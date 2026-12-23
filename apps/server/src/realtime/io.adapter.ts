import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { IncomingMessage } from 'node:http';
import type { Server, ServerOptions } from 'socket.io';
import type { Env } from '../config/env.js';
import { clientIp } from '../http/client-ip.js';
import { Metrics } from '../monitoring/metrics.js';
import { ConnectionLimit } from './connection-limit.js';

export class VeilIoAdapter extends IoAdapter {
  private readonly metrics: Metrics;

  constructor(
    app: INestApplicationContext,
    private readonly env: Env,
  ) {
    super(app);
    this.metrics = app.get(Metrics);
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const { CORS_ORIGINS: origins, TRUST_PROXY, MAX_CONNECTIONS_PER_IP } = this.env;
    const limit = new ConnectionLimit(MAX_CONNECTIONS_PER_IP);
    const settings: Partial<ServerOptions> = {
      ...options,
      cors: { origin: origins, credentials: true },
      allowRequest: (request, decide) => {
        const { origin } = request.headers;
        // CORS não se aplica ao upgrade de WebSocket, então a origem é conferida também no handshake.
        if (origin !== undefined && !origins.includes(origin)) return decide(null, false);
        const accepted = limit.accepts(clientIp(request, TRUST_PROXY));
        if (!accepted) this.metrics.refused.inc({ limit: 'connections' });
        decide(null, accepted);
      },
      // O maior payload legítimo é o pedido de entrada, com poucas centenas de bytes.
      maxHttpBufferSize: 4096,
      // Detecta queda de rede em até ~15 s, dentro da janela de reconexão.
      pingInterval: 10_000,
      pingTimeout: 5_000,
    };
    const server = super.createIOServer(port, settings as ServerOptions) as Server;
    server.engine.on('connection', (connection: { request: IncomingMessage; once(event: 'close', done: () => void): void }) => {
      connection.once('close', limit.track(clientIp(connection.request, TRUST_PROXY)));
    });
    return server;
  }
}
