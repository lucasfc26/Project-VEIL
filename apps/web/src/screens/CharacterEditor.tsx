import { COSMETIC_SLOTS, COSMETICS, FACINGS, type Appearance, type CosmeticSlot, type Facing } from '@veil/game-config';
import { itemId, isAvailable, randomAppearance, requirementOf } from '@veil/game-rules';
import { Button, OptionPicker, Panel } from '@veil/ui';
import { useState } from 'react';
import { optionLabels, slotLabels, strings } from '../app/strings';
import { accountStrings, itemName, requirementText } from '../app/strings-account';
import { useAccount } from '../state/account.store';
import { changeIdentity, useIdentity } from '../state/identity';
import { CharacterPreview } from './CharacterPreview';
import { ApiErrorLine } from './menu/parts';

/** Mantém a relação entre cada slot e o tipo das suas opções. */
const OPTIONS: { readonly [Slot in CosmeticSlot]: readonly Appearance[Slot][] } = COSMETICS;

export function CharacterEditor() {
  const { appearance, owned, account } = useIdentity();
  const saveError = useAccount((state) => state.saveError);
  const [facing, setFacing] = useState<Facing>(0);
  /** Itens trancados em prova: aparecem aqui, mas não são salvos nem vistos pelos outros. */
  const [trial, setTrial] = useState<Partial<Appearance>>({});
  const shown: Appearance = { ...appearance, ...trial };
  const locked = COSMETIC_SLOTS.flatMap((slot) => {
    const requirement = trial[slot] === undefined ? null : requirementOf(slot, trial[slot]);
    return requirement && trial[slot] !== undefined ? [{ id: itemId(slot, trial[slot]), requirement }] : [];
  });

  const choose = <Slot extends CosmeticSlot>(slot: Slot, option: Appearance[Slot]): void => {
    const { [slot]: _previous, ...others } = trial;
    if (isAvailable(slot, option, owned)) {
      setTrial(others as Partial<Appearance>);
      changeIdentity({ appearance: { ...appearance, [slot]: option } });
    } else setTrial({ ...trial, [slot]: option });
  };
  const randomize = (): void => {
    setTrial({});
    changeIdentity({ appearance: randomAppearance(owned, (limit) => Math.floor(Math.random() * limit)) });
  };

  return (
    <Panel title={strings.character} className="editor">
      <div className="editor__stage">
        <CharacterPreview appearance={shown} facing={facing} />
        <Button onClick={() => setFacing((current) => ((current + 1) % FACINGS.length) as Facing)}>{strings.turn}</Button>
        <Button onClick={randomize}>{strings.randomize}</Button>
      </div>
      <div className="editor__slots">
        {COSMETIC_SLOTS.map((slot) => (
          <SlotPicker key={slot} slot={slot} value={shown[slot]} locked={trial[slot] !== undefined} onChange={choose} />
        ))}
        {locked.map(({ id, requirement }) => (
          <p key={id} className="editor__locked" role="status">
            {accountStrings.locked(itemName(id), requirementText(requirement))}
          </p>
        ))}
        {locked.length > 0 && !account && <p className="hint">{accountStrings.lockedVisitor}</p>}
        <p className="hint">{strings.neutrality}</p>
        <ApiErrorLine error={saveError} />
      </div>
    </Panel>
  );
}

interface SlotPickerProps<Slot extends CosmeticSlot> {
  readonly slot: Slot;
  readonly value: Appearance[Slot];
  readonly locked: boolean;
  readonly onChange: (slot: Slot, option: Appearance[Slot]) => void;
}

function SlotPicker<Slot extends CosmeticSlot>({ slot, value, locked, onChange }: SlotPickerProps<Slot>) {
  return (
    <div className={locked ? 'is-locked' : ''}>
      <OptionPicker label={slotLabels[slot]} options={OPTIONS[slot]} value={value} format={(option) => optionLabels[slot][option]} onChange={(option) => onChange(slot, option)} />
    </div>
  );
}
