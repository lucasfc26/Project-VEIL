import 'reflect-metadata';
import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ROOM } from '@veil/game-config';
import { ApiErrorFilter } from './accounts/failure.js';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { VeilIoAdapter } from './realtime/io.adapter.js';
import { MapRepository } from './world/map.repository.js';

export async function createApp(env: Env, options: NestApplicationOptions = {}): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(env), { ...options, bodyParser: false });
  app.useBodyParser('json', { limit: '8kb' });
  app.disable('x-powered-by');
  app.enableCors({ origin: env.CORS_ORIGINS, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE'] });
  // Global porque o corpo da requisição é lido, e pode ser recusado, antes de qualquer controlador.
  app.useGlobalFilters(new ApiErrorFilter());
  app.useWebSocketAdapter(new VeilIoAdapter(app, env));
  // Um mapa inválido deve impedir a subida, não derrubar a primeira sala criada.
  app.get(MapRepository).get(ROOM.defaultMapId);
  return app;
}
