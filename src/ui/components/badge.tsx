export type Tone = 'neutral' | 'ok' | 'warn' | 'bad' | 'info';

export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: string }) => (
  <span className={`badge ${tone}`}>{children}</span>
);
