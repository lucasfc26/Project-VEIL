import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

interface PanelProps {
  readonly title?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function Panel({ title, className = '', children }: PanelProps) {
  return (
    <section className={`veil-panel ${className}`}>
      {title && <h2 className="veil-panel__title">{title}</h2>}
      {children}
    </section>
  );
}

export function Button({ className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={`veil-button ${className}`} {...props} />;
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly label: string;
}

export function TextField({ label, className = '', ...props }: TextFieldProps) {
  const id = useId();
  return (
    <div className={`veil-field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} autoComplete="off" spellCheck={false} {...props} />
    </div>
  );
}

interface OptionPickerProps<T extends string> {
  readonly label: string;
  readonly options: readonly T[];
  readonly value: T;
  readonly format: (option: T) => string;
  readonly onChange: (option: T) => void;
}

/** Seletor cíclico: anterior, valor atual, próximo. */
export function OptionPicker<T extends string>({ label, options, value, format, onChange }: OptionPickerProps<T>) {
  const move = (delta: number): void => {
    const next = options[(options.indexOf(value) + delta + options.length) % options.length];
    if (next !== undefined) onChange(next);
  };
  return (
    <div className="veil-picker" role="group" aria-label={label}>
      <span className="veil-picker__label">{label}</span>
      <button type="button" aria-label={`${label}: anterior`} onClick={() => move(-1)}>
        ◀
      </button>
      <output>{format(value)}</output>
      <button type="button" aria-label={`${label}: próximo`} onClick={() => move(1)}>
        ▶
      </button>
    </div>
  );
}
