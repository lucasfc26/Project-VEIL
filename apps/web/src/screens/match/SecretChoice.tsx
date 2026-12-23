import { Button } from '@veil/ui';
import { useState } from 'react';

interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
}
interface Props<T extends string> {
  readonly legend: string;
  readonly options: readonly Option<T>[];
  readonly confirmLabel: string;
  /** Impede a confirmação e explica o motivo. */
  readonly refuse?: (value: T) => string | null;
  readonly onConfirm: (value: T) => void;
}

/** Escolha em dois passos, para um clique errado não valer como voto ou ação. */
export function SecretChoice<T extends string>({ legend, options, confirmLabel, refuse, onConfirm }: Props<T>) {
  const [value, setValue] = useState<T | null>(null);
  const refusal = value && refuse?.(value);
  return (
    <>
      <p>{legend}</p>
      <div className={`choices ${options.length > 2 ? 'choices--stack' : 'choices--pair'}`}>
        {options.map((option) => (
          <button key={option.value} type="button" className="choice" aria-pressed={value === option.value} onClick={() => setValue(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
      <Button disabled={!value || Boolean(refusal)} onClick={() => value && onConfirm(value)}>
        {confirmLabel}
      </Button>
      {/* O espaço do aviso já existe antes dele: os botões não podem mudar de lugar sob o cursor. */}
      {refuse && <p className="warning choices__refusal">{refusal}</p>}
    </>
  );
}
