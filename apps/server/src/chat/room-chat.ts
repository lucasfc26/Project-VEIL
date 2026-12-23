import { CHAT, type ChatChannel } from '@veil/game-config';
import type { ChatMessage, PlayerId } from '@veil/shared';

interface Entry {
  readonly message: ChatMessage;
  readonly readers: ReadonlySet<PlayerId>;
}

/** Conversa recente de uma sala. Cada mensagem guarda quem pôde ouvi-la, e só essas pessoas a recebem de volta. */
export class RoomChat {
  private readonly history: Entry[] = [];
  private nextId = 1;

  post(author: { readonly id: PlayerId; readonly name: string }, channel: ChatChannel, text: string, readers: readonly PlayerId[]): ChatMessage {
    const message = { id: this.nextId++, channel, from: author.id, name: author.name, text };
    this.history.push({ message, readers: new Set(readers) });
    if (this.history.length > CHAT.historySize) this.history.shift();
    return message;
  }

  readableBy(player: PlayerId): ChatMessage[] {
    return this.history.filter(({ readers }) => readers.has(player)).map(({ message }) => message);
  }
}
