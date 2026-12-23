import { DEFAULT_APPEARANCE } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { playerNameSchema } from './player.js';
import { moveCommandSchema, roomCodeSchema, roomJoinSchema } from './protocol.js';

describe('nome do jogador', () => {
  it.each([['  Ana   Paula ', 'Ana Paula'], ['João', 'João'], ['x_9', 'x_9']])('aceita %j', (input, output) => {
    expect(playerNameSchema.parse(input)).toBe(output);
  });
  it.each(['', 'a', ' ', 'nome-comprido-demais', '<script>', 'a\u200Bb', 'ab\u202Ecd', '-ab', 42])('recusa %j', (input) => {
    expect(playerNameSchema.safeParse(input).success).toBe(false);
  });
});

describe('código da sala', () => {
  it('normaliza caixa e espaços', () => expect(roomCodeSchema.parse(' abc23 ')).toBe('ABC23'));
  it.each(['ABC2', 'ABC234', 'ABC10', 'AB-23'])('recusa %j', (code) => expect(roomCodeSchema.safeParse(code).success).toBe(false));
});

describe('comando de movimento', () => {
  const command = { seq: 1, dx: 1, dy: 0, run: false };
  it('aceita intenção válida', () => expect(moveCommandSchema.parse(command)).toEqual(command));
  it.each([
    ['velocidade adulterada', { ...command, dx: 5 }],
    ['fração de eixo', { ...command, dy: 0.5 }],
    ['posição enviada pelo cliente', { ...command, x: 900, y: 900 }],
    ['sequência inválida', { ...command, seq: 0 }],
    ['sequência infinita', { ...command, seq: Infinity }],
    ['nulo', null],
  ])('recusa %s', (_, payload) => expect(moveCommandSchema.safeParse(payload).success).toBe(false));
});

it('recusa aparência fora do catálogo', () => {
  const request = { code: 'ABC23', name: 'Ana', appearance: DEFAULT_APPEARANCE, account: false };
  expect(roomJoinSchema.safeParse(request).success).toBe(true);
  expect(roomJoinSchema.safeParse({ ...request, appearance: { ...DEFAULT_APPEARANCE, top: 'directory-uniform' } }).success).toBe(false);
});
