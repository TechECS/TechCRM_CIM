export type ConfigValue = string | number | boolean;
export type Config = Readonly<Record<string, ConfigValue>>;

interface OptionBase {
  readonly key: string;
  readonly label: string;
}
export interface SelectOption extends OptionBase {
  readonly type: 'select';
  readonly choices: readonly { readonly value: string; readonly extraCents: number }[];
}
export interface NumberOption extends OptionBase {
  readonly type: 'number';
  readonly min: number;
  readonly max: number;
  /** Unidades incluidas en el precio base. */
  readonly included: number;
  readonly unitCents: number;
}
export interface TextOption extends OptionBase {
  readonly type: 'text';
  readonly pattern: string;
  readonly hint: string;
}
export interface ToggleOption extends OptionBase {
  readonly type: 'toggle';
  readonly extraCents: number;
}
export type ProductOption = SelectOption | NumberOption | TextOption | ToggleOption;

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly family: string;
  readonly billing: 'monthly' | 'once';
  readonly baseCents: number;
  readonly options: readonly ProductOption[];
  /** Productos que el cliente debe tener o contratar a la vez. */
  readonly requires: readonly string[];
  /** Tareas que hay que completar para ponerlo en marcha. */
  readonly steps: readonly string[];
}

export function defaultConfig(product: Product): Config {
  return Object.fromEntries(product.options.map((option) => [option.key, defaultValue(option)]));
}

export function priceOf(product: Product, config: Config): number {
  return product.options.reduce((total, option) => total + extraOf(option, config[option.key]), product.baseCents);
}

export function configErrors(product: Product, config: Config): string[] {
  return product.options.flatMap((option) => {
    const value = config[option.key];
    if (option.type === 'number' && !(Number.isInteger(value) && Number(value) >= option.min && Number(value) <= option.max)) {
      return [`${option.label}: debe estar entre ${option.min} y ${option.max}.`];
    }
    if (option.type === 'text' && !new RegExp(`^(?:${option.pattern})$`).test(String(value ?? ''))) {
      return [`${option.label}: ${option.hint}.`];
    }
    return [];
  });
}

export function describeConfig(product: Product, config: Config): string {
  return product.options
    .flatMap((option) => {
      const value = config[option.key];
      if (option.type === 'toggle') return value ? [option.label] : [];
      return value === undefined || value === '' ? [] : [`${option.label}: ${value}`];
    })
    .join(' · ');
}

function defaultValue(option: ProductOption): ConfigValue {
  switch (option.type) {
    case 'select': return option.choices[0]?.value ?? '';
    case 'number': return option.included;
    case 'text': return '';
    case 'toggle': return false;
  }
}

function extraOf(option: ProductOption, value: ConfigValue | undefined): number {
  switch (option.type) {
    case 'select': return option.choices.find((choice) => choice.value === value)?.extraCents ?? 0;
    case 'number': return Math.max(0, Number(value) - option.included) * option.unitCents;
    case 'toggle': return value ? option.extraCents : 0;
    case 'text': return 0;
  }
}
