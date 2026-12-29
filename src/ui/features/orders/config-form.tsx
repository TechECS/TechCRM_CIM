import type { Config, ConfigValue, ProductOption } from '../../../domain/catalog';
import { Field } from '../../components/field';
import { formatMoney } from '../../format';

export function ConfigForm({ options, config, onChange }: { options: readonly ProductOption[]; config: Config; onChange: (config: Config) => void }) {
  const set = (key: string, value: ConfigValue) => onChange({ ...config, [key]: value });
  return (
    <div className="grid">
      {options.map((option) => (
        <OptionControl key={option.key} option={option} value={config[option.key]} onChange={(value) => set(option.key, value)} />
      ))}
    </div>
  );
}

function OptionControl({ option, value, onChange }: { option: ProductOption; value: ConfigValue | undefined; onChange: (value: ConfigValue) => void }) {
  switch (option.type) {
    case 'select':
      return (
        <Field label={option.label}>
          <select value={String(value)} onChange={(event) => onChange(event.target.value)}>
            {option.choices.map((choice) => (
              <option key={choice.value} value={choice.value}>{choice.value}{choice.extraCents ? ` (+${formatMoney(choice.extraCents)})` : ''}</option>
            ))}
          </select>
        </Field>
      );
    case 'number':
      return (
        <Field label={`${option.label} (${option.included ? `${option.included} incluidos, ` : ''}${formatMoney(option.unitCents)} cada uno)`}>
          <input type="number" min={option.min} max={option.max} value={Number(value) || ''} onChange={(event) => onChange(event.target.valueAsNumber || 0)} />
        </Field>
      );
    case 'text':
      return <Field label={option.label}><input value={String(value ?? '')} title={option.hint} onChange={(event) => onChange(event.target.value)} /></Field>;
    case 'toggle':
      return (
        <label className="check">
          <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />
          {option.label} (+{formatMoney(option.extraCents)})
        </label>
      );
  }
}
