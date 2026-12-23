import type { INestApplication } from '@nestjs/common';
import { DEFAULT_APPEARANCE } from '@veil/game-config';
import type { Account, AccountError, SessionInfo } from '@veil/shared';
import { afterAll, beforeAll, describe, expect, inject, it, onTestFinished } from 'vitest';
import { Database } from '../src/database/database.js';
import { AccountClient, ORIGIN } from './account-client.js';
import { startServer, TestClient, until, unwrap } from './harness.js';

const databaseUrl = inject('databaseUrl');

describe('sem banco de dados', () => {
  it('avisa que não há contas, recusa cadastro e deixa jogar como visitante', async () => {
    const { app, url } = await startServer();
    onTestFinished(() => app.close());
    const visitor = new AccountClient(url);
    expect(await visitor.get('/session')).toEqual({ status: 200, body: { accounts: false, account: null } });
    expect(await visitor.register('ana@exemplo.test', 'Ana')).toMatchObject({ status: 503, body: { error: 'ACCOUNTS_DISABLED' } });
    const client = new TestClient(url);
    onTestFinished(() => client.close());
    expect(unwrap(await client.create('Ana')).roster[0]).toMatchObject({ name: 'Ana', level: null, title: null });
  });
});

describe.skipIf(!databaseUrl)('contas', () => {
  let app: INestApplication;
  let url: string;
  beforeAll(async () => ({ app, url } = await startServer({ DATABASE_URL: databaseUrl!, TRUST_PROXY: '1' })));
  afterAll(() => app.close());

  const db = () => app.get(Database).client;
  let people = 0;
  /** Cada um com e-mail e endereço próprios, para um teste não gastar o limite do outro. */
  async function signUp(name = 'Ana'): Promise<{ client: AccountClient; email: string }> {
    const client = newcomer();
    const email = `pessoa${people}@exemplo.test`;
    expect(await client.register(email, name)).toMatchObject({ status: 201, body: { email, name, xp: 0, title: null, owned: [] } });
    return { client, email };
  }
  const newcomer = (): AccountClient => new AccountClient(url, `10.0.${++people >> 8}.${people & 255}`);

  function play(client: AccountClient): TestClient {
    const player = new TestClient(url, { cookie: client.cookie });
    onTestFinished(() => player.close());
    return player;
  }
  const sessionOf = async (client: AccountClient): Promise<Account | null> => ((await client.get('/session')).body as SessionInfo).account;
  const refusal = (error: AccountError) => expect.objectContaining({ body: { error } });

  describe('cadastro e sessão', () => {
    it('o cadastro já deixa conectado, com cookie inacessível a scripts', async () => {
      const { client, email } = await signUp('Bruna');
      expect(client.setCookie).toMatch(/^veil_session=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000$/);
      expect(await sessionOf(client)).toMatchObject({ email, name: 'Bruna' });
    });

    it('nem a senha nem o token ficam no banco', async () => {
      const { client, email } = await signUp();
      const user = await db().user.findUniqueOrThrow({ where: { email }, include: { sessions: true } });
      expect(user.passwordHash).toMatch(/^scrypt\$32768\$8\$3\$/);
      expect(JSON.stringify(user)).not.toContain(AccountClient.password);
      expect(JSON.stringify(user)).not.toContain(client.cookie.split('=')[1]);
    });

    it('sair encerra a sessão no servidor, não só no navegador', async () => {
      const { client } = await signUp();
      const stolen = newcomer();
      stolen.cookie = client.cookie;
      expect(await client.post('/auth/logout')).toMatchObject({ status: 204 });
      expect(await sessionOf(stolen)).toBeNull();
      expect(await stolen.get('/me/stats')).toEqual(refusal('SIGN_IN_REQUIRED'));
    });

    it('entra com o e-mail em qualquer caixa, e não diz o que estava errado', async () => {
      const { email } = await signUp();
      const other = newcomer();
      expect(await other.post('/auth/login', { email: email.toUpperCase(), password: AccountClient.password })).toMatchObject({ status: 200, body: { email } });
      expect(await newcomer().post('/auth/login', { email, password: 'senha errada mesmo' })).toMatchObject({ status: 401, body: { error: 'WRONG_CREDENTIALS' } });
      expect(await newcomer().post('/auth/login', { email: 'ninguem@exemplo.test', password: 'senha errada mesmo' })).toMatchObject({ status: 401, body: { error: 'WRONG_CREDENTIALS' } });
    });

    it('um e-mail serve para uma conta só', async () => {
      const { email } = await signUp();
      expect(await newcomer().register(email.toUpperCase(), 'Outra')).toMatchObject({ status: 409, body: { error: 'EMAIL_TAKEN' } });
    });

    it.each<[string, object]>([
      ['senha curta', { password: 'curta' }],
      ['e-mail inválido', { email: 'sem-arroba' }],
      ['nome inválido', { name: '<b>' }],
      ['campo a mais', { xp: 9999 }],
    ])('recusa cadastro com %s', async (_, change) => {
      const request = { email: 'x@exemplo.test', password: AccountClient.password, name: 'Ana', appearance: DEFAULT_APPEARANCE, ...change };
      expect(await newcomer().post('/auth/register', request)).toMatchObject({ status: 400, body: { error: 'INVALID_PAYLOAD' } });
    });

    it('recusa nome ofensivo e item não conquistado', async () => {
      const request = { email: 'x@exemplo.test', password: AccountClient.password, name: 'H1tl3r', appearance: DEFAULT_APPEARANCE };
      expect(await newcomer().post('/auth/register', request)).toEqual(refusal('NAME_NOT_ALLOWED'));
      expect(await newcomer().post('/auth/register', { ...request, name: 'Ana', appearance: { ...DEFAULT_APPEARANCE, face: 'visor' } })).toEqual(refusal('ITEM_LOCKED'));
    });

    it('sessão vencida não vale', async () => {
      const { client, email } = await signUp();
      await db().authSession.updateMany({ where: { user: { email } }, data: { expiresAt: new Date(Date.now() - 1000) } });
      expect(await sessionOf(client)).toBeNull();
      expect(client.setCookie).toContain('Max-Age=0');
    });

    it('na metade do prazo a sessão é renovada', async () => {
      const { client, email } = await signUp();
      await db().authSession.updateMany({ where: { user: { email } }, data: { expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });
      client.setCookie = '';
      expect(await sessionOf(client)).toMatchObject({ email });
      expect(client.setCookie).toContain('Max-Age=2592000');
      const session = await db().authSession.findFirstOrThrow({ where: { user: { email } } });
      expect(session.expiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * 24 * 60 * 60 * 1000);
    });
  });

  describe('proteções', () => {
    it('recusa escrita vinda de outro site ou sem origem', async () => {
      const { client } = await signUp();
      for (const origin of ['https://outro.test', '']) {
        client.origin = origin;
        expect(await client.patch('/me', { name: 'Trocado' })).toEqual(refusal('INVALID_PAYLOAD'));
      }
      client.origin = ORIGIN;
      expect(await sessionOf(client)).toMatchObject({ name: 'Ana' });
    });

    it('limita tentativas de senha contra uma conta, mesmo de endereços diferentes', async () => {
      const { email } = await signUp();
      const statuses: number[] = [];
      for (let i = 0; i < 10; i++) statuses.push((await newcomer().post('/auth/login', { email, password: `tentativa ${i}` })).status);
      expect(statuses.slice(0, 8)).toEqual(Array(8).fill(401));
      expect(statuses.slice(8)).toEqual([429, 429]);
    });

    it('limita cadastros e entradas por endereço, sem confiar em cabeçalho forjado', async () => {
      const { app: strict, url: direct } = await startServer({ DATABASE_URL: databaseUrl!, TRUST_PROXY: '0' });
      onTestFinished(() => strict.close());
      const statuses: number[] = [];
      for (let i = 0; i < 14; i++) statuses.push((await new AccountClient(direct, `172.16.0.${i}`).post('/auth/login', { email: 'x' })).status);
      expect(statuses.filter((status) => status === 429)).toHaveLength(2);
    });

    it('JSON malformado ou grande demais é recusado sem detalhes', async () => {
      const client = newcomer();
      expect(await client.raw('/auth/login', '{"email":')).toEqual(refusal('INVALID_PAYLOAD'));
      expect(await client.raw('/auth/login', JSON.stringify({ email: 'x'.repeat(20_000) }))).toEqual(refusal('INVALID_PAYLOAD'));
    });
  });

  describe('perfil', () => {
    it('muda nome, aparência e título, dentro do que foi conquistado', async () => {
      const { client, email } = await signUp();
      expect(await client.patch('/me', { name: 'Nova Ana', title: 'recruit' })).toMatchObject({ status: 200, body: { name: 'Nova Ana', title: 'recruit' } });
      expect(await client.patch('/me', { title: 'legend' })).toEqual(refusal('ITEM_LOCKED'));
      expect(await client.patch('/me', { appearance: { ...DEFAULT_APPEARANCE, hair: 'ponytail' } })).toEqual(refusal('ITEM_LOCKED'));
      expect(await client.patch('/me', { xp: 100_000 })).toEqual(refusal('INVALID_PAYLOAD'));

      // Nível 2 libera o rabo de cavalo na visita seguinte, mesmo que ninguém o tenha entregado.
      await db().playerProfile.updateMany({ where: { user: { email } }, data: { xp: 200 } });
      expect((await sessionOf(client))?.owned).toEqual(expect.arrayContaining(['hair/ponytail', 'accessory/armband']));
      expect(await client.patch('/me', { appearance: { ...DEFAULT_APPEARANCE, hair: 'ponytail' } })).toMatchObject({ status: 200, body: { appearance: { hair: 'ponytail' } } });
    });

    it('trocar a senha exige a atual e encerra as outras sessões', async () => {
      const { client, email } = await signUp();
      const other = newcomer();
      await other.post('/auth/login', { email, password: AccountClient.password });
      expect(await client.post('/me/password', { current: 'não é esta', next: 'outra senha longa' })).toEqual(refusal('WRONG_CREDENTIALS'));
      expect(await client.post('/me/password', { current: AccountClient.password, next: 'outra senha longa' })).toMatchObject({ status: 204 });
      expect(await sessionOf(client)).not.toBeNull();
      expect(await sessionOf(other)).toBeNull();
      expect(await newcomer().post('/auth/login', { email, password: 'outra senha longa' })).toMatchObject({ status: 200 });
    });

    it('excluir a conta exige a senha e apaga o que identifica a pessoa', async () => {
      const { client, email } = await signUp();
      expect(await client.delete('/me', { password: 'não é esta' })).toEqual(refusal('WRONG_CREDENTIALS'));
      expect(await client.delete('/me', { password: AccountClient.password })).toMatchObject({ status: 204 });
      expect(await db().user.count({ where: { email } })).toBe(0);
      expect(await sessionOf(client)).toBeNull();
    });
  });

  describe('na sala', () => {
    it('o nome vem da conta, não do pedido, e o nível aparece para todos', async () => {
      const { client } = await signUp('Clara');
      await client.patch('/me', { title: 'recruit' });
      const session = unwrap(await play(client).create('Impostora', { account: true }));
      expect(session.roster[0]).toMatchObject({ name: 'Clara', level: 1, title: 'recruit' });
      expect(JSON.stringify(session)).not.toContain('exemplo.test');
    });

    it('sem sessão válida, pedir para entrar com a conta é recusado', async () => {
      const player = new TestClient(url);
      onTestFinished(() => player.close());
      expect(await player.create('Ana', { account: true })).toEqual({ ok: false, error: 'SIGN_IN_REQUIRED' });
    });

    it('itens e emotes trancados não entram na sala', async () => {
      const { client, email } = await signUp();
      const appearance = { ...DEFAULT_APPEARANCE, face: 'respirator' } as const;
      const player = play(client);
      expect(await player.create('Ana', { account: true, appearance })).toEqual({ ok: false, error: 'ITEM_LOCKED' });
      expect(await play(client).create('Ana', { appearance })).toEqual({ ok: false, error: 'ITEM_LOCKED' });
      unwrap(await player.create('Ana', { account: true }));
      expect(await player.socket.emitWithAck('player:emote', { emote: 'salute' })).toEqual({ ok: false, error: 'NOT_ALLOWED' });

      await db().playerProfile.updateMany({ where: { user: { email } }, data: { xp: 5000 } });
      const richer = play(client);
      unwrap(await richer.create('Ana', { account: true, appearance }));
      expect(await richer.socket.emitWithAck('player:emote', { emote: 'salute' })).toEqual({ ok: true });
    });

    it('a mesma conta não ocupa duas vagas: a segunda conexão retoma a primeira', async () => {
      const { client } = await signUp();
      const first = play(client);
      const { room, self } = unwrap(await first.create('Ana', { account: true }));
      const second = play(client);
      const again = unwrap(await second.join(room.code, 'Ana', { account: true }));
      expect(again.self.id).toBe(self.id);
      expect(again.roster).toHaveLength(1);
      await until(() => first.socket.disconnected, 'primeira conexão encerrada');
    });

    it('denúncia guarda a conversa que o denunciante podia ler', async () => {
      const { client } = await signUp('Dora');
      const host = play(client);
      const { room } = unwrap(await host.create('Dora', { account: true }));
      const guest = new TestClient(url);
      onTestFinished(() => guest.close());
      const { self } = unwrap(await guest.join(room.code, 'Provocador'));
      await guest.say('global', 'mensagem denunciada');
      await until(() => host.chat.length > 0, 'mensagem lida');
      expect(await host.socket.emitWithAck('player:report', { playerId: self.id, reason: 'offensive' })).toEqual({ ok: true });
      expect(await host.socket.emitWithAck('player:report', { playerId: 99, reason: 'offensive' })).toEqual({ ok: false, error: 'UNAVAILABLE' });
      const report = await db().playerReport.findFirstOrThrow({ where: { roomCode: room.code } });
      expect(report).toMatchObject({ reporterName: 'Dora', reportedName: 'Provocador', reportedProfileId: null, reason: 'offensive', messages: [{ text: 'mensagem denunciada', name: 'Provocador' }] });
    });
  });
});
