import { DEFAULT_APPEARANCE } from '@veil/game-config';

export const ORIGIN = 'http://localhost:5173';

interface Reply {
  readonly status: number;
  readonly body: unknown;
}

/** Navegador de teste: guarda o cookie da sessão e envia a origem do jogo. */
export class AccountClient {
  static readonly password = 'correta bateria cavalo';
  cookie = '';
  setCookie = '';
  origin = ORIGIN;

  constructor(
    private readonly url: string,
    private readonly ip = '10.255.0.1',
  ) {}

  register(email: string, name: string): Promise<Reply> {
    return this.post('/auth/register', { email, password: AccountClient.password, name, appearance: DEFAULT_APPEARANCE });
  }

  get(path: string): Promise<Reply> {
    return this.send('GET', path);
  }
  post(path: string, body: unknown = {}): Promise<Reply> {
    return this.send('POST', path, JSON.stringify(body));
  }
  patch(path: string, body: unknown): Promise<Reply> {
    return this.send('PATCH', path, JSON.stringify(body));
  }
  delete(path: string, body: unknown): Promise<Reply> {
    return this.send('DELETE', path, JSON.stringify(body));
  }
  raw(path: string, body: string): Promise<Reply> {
    return this.send('POST', path, body);
  }

  private async send(method: string, path: string, body?: string): Promise<Reply> {
    const headers = { 'content-type': 'application/json', 'x-forwarded-for': this.ip, ...(this.origin && { origin: this.origin }), ...(this.cookie && { cookie: this.cookie }) };
    const response = await fetch(`${this.url}/api${path}`, { method, headers, ...(body === undefined ? {} : { body }) });
    const [cookie] = response.headers.getSetCookie();
    if (cookie) {
      this.setCookie = cookie;
      this.cookie = cookie.split(';')[0]!;
    }
    const text = await response.text();
    return { status: response.status, body: text ? (JSON.parse(text) as unknown) : null };
  }
}
