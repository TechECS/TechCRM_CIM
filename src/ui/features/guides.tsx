import { useState } from 'react';
import { normalizeText } from '../../domain/customer';
import { useCrm } from '../crm-context';

/** Guías rápidas para atender los casos habituales. */
export function Guides() {
  const { crm } = useCrm();
  const [query, setQuery] = useState('');
  const text = normalizeText(query);
  const guides = crm.settings.guides.filter((guide) => normalizeText(`${guide.title} ${guide.text}`).includes(text));
  return (
    <section className="guides" aria-labelledby="guides-title">
      <h2 id="guides-title">Guías de atención</h2>
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar guía" aria-label="Buscar guía" />
      {guides.map((guide) => <details key={guide.title}><summary>{guide.title}</summary><p>{guide.text}</p></details>)}
      {!guides.length && <p>No hay guías con ese texto.</p>}
    </section>
  );
}
