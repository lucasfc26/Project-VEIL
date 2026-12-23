import type { MapObject, MissionTask, PrivatePlayerState } from '@veil/shared';
import { describe, expect, it } from 'vitest';
import { isOffered, nearestObject } from './interaction';

const object = (id: string, x: number, patch: Partial<MapObject> = {}): MapObject => ({
  id,
  kind: 'Locker',
  label: id,
  area: { x, y: 0, width: 20, height: 20 },
  seat: null,
  prop: null,
  gates: [],
  initialState: null,
  document: null,
  requires: null,
  triggers: null,
  target: null,
  views: [],
  task: null,
  ...patch,
});

describe('objeto em foco', () => {
  const near = object('near', 30);
  const far = object('far', -40);

  it('é o mais próximo ao alcance', () => {
    expect(nearestObject([far, near], { x: 15, y: 12 }, [], null)?.id).toBe('near');
  });

  it('ignora o que está em uso ou longe demais', () => {
    expect(nearestObject([near], { x: 15, y: 12 }, ['near'], null)).toBeNull();
    expect(nearestObject([near], { x: 300, y: 12 }, [], null)).toBeNull();
  });

  it('só oferece um conserto durante o evento correspondente', () => {
    const panel = object('panel', 30, { kind: 'ElectricalPanel', requires: 'POWER_OUTAGE' });
    expect(nearestObject([panel], { x: 15, y: 12 }, [], null)).toBeNull();
    expect(nearestObject([panel], { x: 15, y: 12 }, [], 'SECURITY_ALERT')).toBeNull();
    expect(nearestObject([panel], { x: 15, y: 12 }, [], 'POWER_OUTAGE')?.id).toBe('panel');
  });
});

describe('pontos da operação', () => {
  const station = object('station', 0, { task: 'circuit' });
  const uplink = object('uplink', 0, { kind: 'DecisionPoint' });
  const inField = (patch: Partial<MissionTask>, action: PrivatePlayerState['action'] = null): PrivatePlayerState => ({
    faction: 'resistance',
    allies: [],
    vote: null,
    action,
    mission: { tasks: [{ id: 'station', puzzle: { kind: 'sequence', items: [2, 1] }, done: false, ...patch }], team: { done: 0, total: 1 } },
  });

  it('só oferece as próprias tarefas, e enquanto estão pendentes', () => {
    expect(isOffered(station, inField({}))).toBe(true);
    expect(isOffered(station, inField({ done: true }))).toBe(false);
    expect(isOffered(station, inField({ id: 'other' }))).toBe(false);
    expect(isOffered(station, null)).toBe(false);
  });

  it('só oferece o ponto de decisão a quem ainda não decidiu', () => {
    expect(isOffered(uplink, inField({}))).toBe(true);
    expect(isOffered(uplink, inField({}, 'success'))).toBe(false);
    expect(isOffered(uplink, { ...inField({}), mission: null })).toBe(false);
  });

  it('não esconde os demais objetos', () => {
    expect(isOffered(object('locker', 0), null)).toBe(true);
  });
});
