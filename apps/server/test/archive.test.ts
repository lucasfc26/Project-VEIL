import type { INestApplication } from '@nestjs/common';
import { ACHIEVEMENTS, DEFAULT_SETTINGS } from '@veil/game-config';
import type { MatchDetail, MatchPage, PlayerStats, SessionInfo } from '@veil/shared';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, inject, it, onTestFinished, vi } from 'vitest';
import { MatchArchive } from '../src/archive/match-archive.js';
import { Database } from '../src/database/database.js';
import type { FinishedMatch, MatchRecord } from '../src/match/match-record.js';
import { RoomRegistry } from '../src/rooms/room.registry.js';
import { autoplay } from '../scripts/bot-brain.js';
import { AccountClient } from './account-client.js';
import { autoMission, startServer, TestClient, until, unwrap, type Seat } from './harness.js';
import { ballot, finishedRecord, mission } from './record.fixture.js';

const databaseUrl = inject('databaseUrl');

describe.skipIf(!databaseUrl)('arquivo de partidas', () => {
  let app: INestApplication;
  let url: string;
  beforeAll(async () => ({ app, url } = await startServer({ DATABASE_URL: databaseUrl!, TRUST_PROXY: '1' })));
  afterAll(() => app.close());

  const db = () => app.get(Database).client;
  const archive = () => app.get(MatchArchive);
  let people = 0;

  async function signUp(name: string): Promise<{ client: AccountClient; profileId: string }> {
    const client = new AccountClient(url, `10.1.0.${++people}`);
    const email = `arquivo${people}@exemplo.test`;
    expect(await client.register(email, name)).toMatchObject({ status: 201 });
    return { client, profileId: (await db().playerProfile.findFirstOrThrow({ where: { user: { email } } })).id };
  }

  function finished(profiles: Readonly<Record<number, string>>, record: Partial<MatchRecord> = {}, abandoned: readonly number[] = []): FinishedMatch {
    return {
      room: { id: randomUUID(), code: 'ABC23', createdAt: Date.UTC(2026, 11, 1, 19, 50) },
      settings: DEFAULT_SETTINGS,
      record: finishedRecord(record),
      seats: [1, 2, 3, 4, 5].map((id) => ({ id, name: `Jogador ${id}`, profileId: profiles[id] ?? null, abandoned: abandoned.includes(id) })),
    };
  }

  it('distribui XP, conquistas e itens uma única vez por conquista', async () => {
    const { client, profileId } = await signUp('Ana');
    const [first] = await archive().save(finished({ 1: profileId }));
    // Vitória com três missões (180), mais primeira operação, célula livre e varredura limpa.
    const bonus = ACHIEVEMENTS.first_operation + ACHIEVEMENTS.free_cell + ACHIEVEMENTS.clean_sweep;
    expect(first).toMatchObject({ profileId, xpGained: 180 + bonus, xp: 180 + bonus, level: 2 });
    expect(first!.achievements.toSorted()).toEqual(['clean_sweep', 'first_operation', 'free_cell']);
    expect(first!.items.toSorted()).toEqual(['accessory/armband', 'hair/ponytail']);

    const [second] = await archive().save(finished({ 1: profileId }));
    // Chega ao nível 3, que libera mais dois itens, e nada se repete.
    expect(second).toMatchObject({ xpGained: 180, achievements: [], xp: 360 + bonus, level: 3 });
    expect(second!.items.toSorted()).toEqual(['accessory/toolbelt', 'emote/salute']);
    expect(second!.owned.toSorted()).toEqual(['accessory/armband', 'accessory/toolbelt', 'emote/salute', 'hair/ponytail']);
    expect(((await client.get('/session')).body as SessionInfo).account).toMatchObject({ xp: 360 + bonus, achievements: { length: 3 } });
  });

  it('duas partidas da mesma conta terminando juntas não repetem conquista nem perdem XP', async () => {
    const { profileId } = await signUp('Bia');
    const rewards = (await Promise.all([1, 2, 3, 4].map(() => archive().save(finished({ 1: profileId }))))).flat();
    expect(rewards).toHaveLength(4);
    expect(rewards.flatMap(({ achievements }) => achievements)).toHaveLength(3);
    const { xp } = await db().playerProfile.findUniqueOrThrow({ where: { id: profileId } });
    expect(xp).toBe(rewards.reduce((sum, reward) => sum + reward.xpGained, 0));
  });

  it('quem abandona fica com a partida no histórico e sem recompensa', async () => {
    const { client, profileId } = await signUp('Caio');
    expect(await archive().save(finished({ 1: profileId }, {}, [1]))).toEqual([]);
    expect((await client.get('/me/stats')).body).toMatchObject({ abandoned: 1, resistance: { played: 0, won: 0 } } satisfies Partial<PlayerStats>);
    expect((await client.get('/me/matches')).body).toMatchObject({ matches: [{ abandoned: true, xpGained: 0 }] });
  });

  it('estatísticas separam as facções', async () => {
    const { client, profileId } = await signUp('Davi');
    await archive().save(finished({ 1: profileId }));
    await archive().save(finished({ 4: profileId }));
    await archive().save(finished({ 5: profileId }, { victory: { winner: 'infiltrator', reason: 'rejections' } }));
    expect((await client.get('/me/stats')).body).toEqual({
      resistance: { played: 1, won: 1 },
      infiltrator: { played: 2, won: 1 },
      abandoned: 0,
      missionsJoined: 3,
      tasksDone: 6,
    });
  });

  it('o histórico é paginado do mais recente para o mais antigo', async () => {
    const { client, profileId } = await signUp('Eva');
    const start = Date.UTC(2026, 11, 2);
    for (let i = 0; i < 13; i++) await archive().save(finished({ 1: profileId }, { startedAt: start + i * 1000, endedAt: start + i * 1000 + 500 }));
    const first = (await client.get('/me/matches')).body as MatchPage;
    const rest = (await client.get(`/me/matches?before=${first.next}`)).body as MatchPage;
    expect([first.matches.length, rest.matches.length, rest.next]).toEqual([10, 3, null]);
    const ends = [...first.matches, ...rest.matches].map(({ endedAt }) => endedAt);
    expect(ends).toEqual(ends.toSorted().reverse());
    expect(await client.get('/me/matches?before=1;DROP')).toMatchObject({ status: 400 });
  });

  it('o detalhe mostra facções e votos, nunca quem sabotou, e só a quem jogou', async () => {
    const { client, profileId } = await signUp('Fábio');
    const missions = [mission(1, [ballot([1, 4], { 2: false, 3: null }, true)], { success: false })];
    await archive().save(finished({ 2: profileId }, { missions, victory: { winner: 'infiltrator', reason: 'missions' } }));
    const [summary] = ((await client.get('/me/matches')).body as MatchPage).matches;
    const detail = (await client.get(`/me/matches/${summary!.id}`)).body as MatchDetail;
    expect(detail).toMatchObject({
      seat: 2,
      players: [1, 2, 3, 4, 5].map((seat) => ({ seat, faction: seat > 3 ? 'infiltrator' : 'resistance' })),
      missions: [{ number: 1, result: { success: false, sabotages: 1, methods: [2] }, ballots: [{ leader: 1, team: [1, 4], votes: { length: 5 } }] }],
    });
    expect(JSON.stringify(detail)).not.toMatch(/"action|sabotage"/);
    // Mas a auditoria sabe.
    expect(await db().missionAction.findMany({ where: { mission: { matchId: summary!.id }, action: 'sabotage' } })).toMatchObject([{ seat: 1, method: 2 }]);

    const { client: outsider } = await signUp('Gil');
    expect(await outsider.get(`/me/matches/${summary!.id}`)).toMatchObject({ status: 404 });
  });

  it('excluir a conta desliga o histórico da pessoa sem apagar o dos outros', async () => {
    const [gone, stays] = [await signUp('Helena'), await signUp('Ícaro')];
    await archive().save(finished({ 1: gone.profileId, 2: stays.profileId }));
    await db().matchPlayer.updateMany({ where: { profileId: gone.profileId }, data: { name: 'Helena' } });
    expect(await gone.client.delete('/me', { password: AccountClient.password })).toMatchObject({ status: 204 });
    const [summary] = ((await stays.client.get('/me/matches')).body as MatchPage).matches;
    const detail = JSON.stringify((await stays.client.get(`/me/matches/${summary!.id}`)).body);
    expect(detail).toContain('Conta removida');
    expect(detail).not.toContain('Helena');
  });

  it('uma conta excluída durante a partida não impede a gravação', async () => {
    const { client, profileId } = await signUp('Joana');
    const { profileId: other } = await signUp('Kátia');
    await client.delete('/me', { password: AccountClient.password });
    const match = finished({ 1: profileId, 2: other });
    expect(await archive().save(match)).toMatchObject([{ profileId: other }]);
    expect(await db().match.count({ where: { roomId: match.room.id } })).toBe(1);
  });

  it('uma falha passageira do banco é repetida', async () => {
    const transaction = vi.spyOn(db(), '$transaction').mockRejectedValueOnce(new Error('conexão perdida'));
    onTestFinished(() => transaction.mockRestore());
    const match = finished({});
    await archive().save(match);
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(await db().match.count({ where: { roomId: match.room.id } })).toBe(1);
  });

  it('partida jogada pela rede chega ao histórico e a recompensa só ao dono', { timeout: 40_000 }, async () => {
    const accounts = [await signUp('Lia'), await signUp('Marcos')];
    const seats: Seat[] = [];
    for (let i = 0; i < 5; i++) {
      const client = new TestClient(url, i < 2 ? { cookie: accounts[i]!.client.cookie } : {});
      onTestFinished(() => client.close());
      const entry = { account: i < 2 };
      const session = unwrap(await (seats[0] ? client.join(seats[0].session.room.code, `Visitante ${i}`, entry) : client.create('Lia', entry)));
      seats.push({ client, session, id: session.self.id });
    }
    for (const { client } of seats.slice(1)) await client.socket.emitWithAck('room:ready', { ready: true });
    expect(await seats[0]!.client.socket.emitWithAck('room:start')).toEqual({ ok: true });
    const stops = seats.flatMap((seat) => [autoplay(seat.client.socket, seat.id, () => seat.client.game, () => 0), autoMission(app, seat)]);
    onTestFinished(() => stops.forEach((stop) => stop()));
    // Os bots dispensam a tela final na hora, então o último estado é guardado ao passar.
    const final = await until(() => (seats[0]!.client.match?.phase === 'FINISHED' ? seats[0]!.client.match : undefined), 'fim da partida', 30_000);
    await until(() => seats[0]!.client.rewards.length === 1 && seats[1]!.client.rewards.length === 1, 'recompensas');
    expect(seats.slice(2).flatMap(({ client }) => client.rewards)).toEqual([]);

    const { matches } = (await accounts[0]!.client.get('/me/matches')).body as MatchPage;
    expect(matches).toMatchObject([{ id: seats[0]!.client.rewards[0]!.matchId, playerCount: 5, winner: final.outcome!.winner }]);
    const detail = (await accounts[0]!.client.get(`/me/matches/${matches[0]!.id}`)).body as MatchDetail;
    expect(detail.players.map(({ name }) => name)).toEqual(['Lia', 'Marcos', 'Visitante 2', 'Visitante 3', 'Visitante 4']);
    expect(detail.missions.map(({ ballots }) => ballots.length)).toEqual(final.missions.map(({ ballots }) => ballots.length).filter(Boolean));

    // A sala só consta como fechada depois que todos saem.
    const { code } = seats[0]!.session.room;
    const { roomId } = await db().match.findUniqueOrThrow({ where: { id: matches[0]!.id } });
    expect((await db().gameRoom.findUniqueOrThrow({ where: { id: roomId } })).closedAt).toBeNull();
    stops.forEach((stop) => stop());
    for (const { client } of seats) client.socket.emit('room:leave');
    // Com a partida ainda na tela de fim, as vagas são abandonadas e liberadas no passo seguinte.
    await until(() => !app.get(RoomRegistry).find(code), 'sala encerrada');
    await vi.waitFor(async () => expect((await db().gameRoom.findUniqueOrThrow({ where: { id: roomId } })).closedAt).not.toBeNull());
  });
});
