import { CHAT } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { chatMessageSchema, chatTextSchema } from './chat.js';

describe('texto do chat', () => {
  it('normaliza espaços e remove controles, invisíveis e inversores de direção', () => {
    expect(chatTextSchema.parse('  olá\n\tcélula  ')).toBe('olá célula');
    expect(chatTextSchema.parse('a\u202Eb\u200Bc\u0007')).toBe('abc');
    expect(chatTextSchema.parse('Ação às 3h! ✊')).toBe('Ação às 3h! ✊');
  });

  it('recusa vazio, só invisíveis e longo demais', () => {
    for (const text of ['', '   ', '\u200B\u200B', 'x'.repeat(CHAT.maxLength + 1)]) expect(chatTextSchema.safeParse(text).success).toBe(false);
  });

  it('recusa canal desconhecido e campos extras', () => {
    expect(chatMessageSchema.safeParse({ channel: 'admin', text: 'oi' }).success).toBe(false);
    expect(chatMessageSchema.safeParse({ channel: 'global', text: 'oi', from: 3 }).success).toBe(false);
  });
});
