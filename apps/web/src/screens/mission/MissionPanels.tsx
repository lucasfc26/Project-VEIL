import { MISSION, ROOM, SABOTAGE_METHODS } from '@veil/game-config';
import { isActionAllowed } from '@veil/game-rules';
import { nearestRoom, type MapObject, type MissionActionRequest, type MissionTask } from '@veil/shared';
import { Button, Panel } from '@veil/ui';
import { useEffect, useState } from 'react';
import { matchStrings, operationNames } from '../../app/strings-match';
import { minigameText, missionStrings as text, operationText } from '../../app/strings-mission';
import type { GameClient } from '../../net/game-client';
import { useSession } from '../../state/session.store';
import { useUi } from '../../state/ui.store';
import { Icon, TeamNames } from '../match/parts';
import { SecretChoice } from '../match/SecretChoice';
import { useCountdown, useMatch, type MatchView } from '../match/use-match';
import { useUsedObject } from '../world/use-world';
import { MinigameView } from './minigames';

interface Props {
  readonly client: GameClient;
  readonly match: MatchView;
}

/** Tempo parado depois de uma resposta errada. Tentar tudo às cegas sai mais caro que resolver. */
const WRONG_MS = 1500;

/** Nome da sala do mapa em que um objeto está. O que fica preso à parede de cima pertence à sala logo abaixo. */
function useRoomOf(): (matches: (object: MapObject) => boolean) => string {
  const map = useUi((state) => state.map);
  return (matches) => {
    const area = map?.objects.find(matches)?.area;
    return (area && map && nearestRoom(map, area.x + area.width / 2, area.y + area.height)?.label) ?? '';
  };
}

const operationOf = ({ state }: MatchView) => state.missions[state.missionIndex]?.operation;

/** Nome e objetivo da operação, por alguns segundos, na chegada ao local. */
export function OperationBanner() {
  const mapId = useSession((state) => state.session?.room.mapId);
  const match = useMatch();
  const operation = match && operationOf(match);
  if (!operation || mapId === ROOM.defaultMapId || match.state.phase !== 'MISSION') return null;
  return (
    <div key={mapId} className="operation-banner" role="status">
      <strong>{text.operation(operationNames[operation])}</strong>
      <span>{operationText[operation].goal}</span>
    </div>
  );
}

/** Aparelho em uso: o minigame da tarefa ou o registro da decisão. */
export function DevicePanel({ client }: { readonly client: GameClient }) {
  const object = useUsedObject();
  const match = useMatch();
  if (!object || !match) return null;
  const task = match.self.mission?.tasks.find(({ id, done }) => id === object.id && !done);
  const isDeciding = object.kind === 'DecisionPoint' && match.self.action === null;
  if (!task && !isDeciding) return null;
  return (
    <div className="hud__card hud__card--device">
      {task ? (
        <TaskCard key={task.id} client={client} task={task} step={match.state.step} />
      ) : (
        <Panel className="device" title={text.decisionTitle}>
          <DecisionForm client={client} match={match} />
          <Release client={client} />
        </Panel>
      )}
    </div>
  );
}

function Release({ client, warning }: { readonly client: GameClient; readonly warning?: string | false }) {
  return (
    <footer>
      <Button onClick={() => void client.interact(null)}>{text.leave}</Button>
      <span className={warning ? 'warning' : 'hint'} role="status">
        {warning || text.leaveHint}
      </span>
    </footer>
  );
}

function TaskCard({ client, task: { id, puzzle }, step }: { readonly client: GameClient; readonly task: MissionTask; readonly step: number }) {
  const [status, setStatus] = useState<'open' | 'checking' | 'wrong'>('open');
  /** Uma resposta errada recomeça o minigame. */
  const [attempt, setAttempt] = useState(0);
  const { name, how } = minigameText[puzzle.kind];

  useEffect(() => {
    if (status !== 'wrong') return;
    const timer = setTimeout(() => {
      setStatus('open');
      setAttempt((value) => value + 1);
    }, WRONG_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const submit = async (answer: readonly number[]): Promise<void> => {
    if (status !== 'open') return;
    setStatus('checking');
    const refusal = await client.solve({ step, taskId: id, answer: [...answer] });
    // Aceita, a tarefa sai da lista e o personagem larga o aparelho: o servidor avisa os dois.
    if (refusal === null) return;
    if (refusal !== 'WRONG_ANSWER') client.notify(refusal);
    setStatus('wrong');
  };
  return (
    <Panel className={`device device--${puzzle.kind}`} title={name}>
      <p>{how}</p>
      <MinigameView key={attempt} puzzle={puzzle} locked={status !== 'open'} submit={(answer) => void submit(answer)} />
      <Release client={client} warning={status === 'wrong' && text.wrong} />
    </Panel>
  );
}

type Choice = 'success' | `sabotage-${number}`;
const toAction = (choice: Choice): MissionActionRequest['action'] => (choice === 'success' ? 'success' : 'sabotage');

/**
 * O formulário é o mesmo para as duas facções, inclusive as sabotagens: quem espia o monitor não
 * descobre nada. A recusa aqui é só orientação; quem impede de fato é o servidor.
 */
function DecisionForm({ client, match: { state, self } }: Props) {
  const operation = state.missions[state.missionIndex]?.operation;
  if (!operation) return null;
  const sabotages = Array.from({ length: SABOTAGE_METHODS }, (_, method) => ({
    value: `sabotage-${method}` as const,
    label: text.sabotage(operationText[operation].sabotages[method]?.action ?? ''),
  }));
  const confirm = (choice: Choice): void => {
    const method = sabotages.findIndex(({ value }) => value === choice);
    void client.act(method < 0 ? { step: state.step, action: 'success' } : { step: state.step, action: 'sabotage', method });
  };
  return (
    <SecretChoice<Choice>
      key={state.step}
      legend={matchStrings.yourAction}
      options={[{ value: 'success', label: matchStrings.succeed }, ...sabotages]}
      confirmLabel={matchStrings.confirmAction}
      refuse={(choice) => (isActionAllowed(self.faction, toAction(choice)) ? null : matchStrings.loyalCannotSabotage)}
      onConfirm={confirm}
    />
  );
}

/** Quem está em campo vê as próprias tarefas; quem ficou, só quantos já agiram. */
export function MissionPanel({ client, match }: Props) {
  const { state, self, me, nameOf } = match;
  if (self.mission && state.team.includes(me)) return <Assignment client={client} match={match} />;
  return (
    <>
      <p>{matchStrings.onMission}</p>
      <TeamNames team={state.team} nameOf={nameOf} />
      <p className="hint">{matchStrings.meanwhile}</p>
      <p className="hint">{matchStrings.actedCount(state.acted, state.team.length)}</p>
    </>
  );
}

function Assignment({ client, match }: Props) {
  const { state, self } = match;
  const seconds = useCountdown();
  const roomOf = useRoomOf();
  const used = useUsedObject();
  if (!self.mission) return null;
  const { tasks, team } = self.mission;
  const isLastCall = seconds < MISSION.remoteActionMs / 1000;
  return (
    <>
      <ul className="tasks" aria-label={text.tasks}>
        {tasks.map(({ id, puzzle, done }) => (
          <li key={id} className={done ? 'is-done' : ''}>
            <Icon name={done ? 'approve' : 'waiting'} />
            <span>
              {minigameText[puzzle.kind].name} <small>{roomOf((object) => object.id === id)}</small>
            </span>
          </li>
        ))}
      </ul>
      {self.action !== null && <p>{matchStrings.actionSaved}</p>}
      {self.action === null && !isLastCall && <p>{text.toDecision(roomOf(({ kind }) => kind === 'DecisionPoint'))}</p>}
      {self.action === null && isLastCall && used?.kind !== 'DecisionPoint' && (
        <>
          <p className="warning">{text.decideNow}</p>
          <DecisionForm client={client} match={match} />
        </>
      )}
      <p className="hint">
        {text.team(team.done, team.total)} · {matchStrings.actedCount(state.acted, state.team.length)}
      </p>
    </>
  );
}
