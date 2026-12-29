import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createDemo } from './infrastructure/demo/create-demo';
import { App } from './ui/app';
import { CrmProvider } from './ui/crm-context';
import './ui/styles.css';

/** Único sitio donde se elige la infraestructura. La segunda etapa cambiará createDemo por la API. */
function Demo() {
  const [{ crm, session }, setDemo] = useState(createDemo);
  const [agent, setAgent] = useState(session.agent);
  const [generation, setGeneration] = useState(0);
  const changeAgent = (name: string) => { session.agent = name; setAgent(name); };
  const reset = () => {
    session.reset();
    const demo = createDemo();
    setDemo(demo);
    setAgent(demo.session.agent);
    setGeneration(generation + 1);
  };
  return (
    <CrmProvider key={generation} crm={crm} agent={agent}>
      <App agents={session.agents} onAgentChange={changeAgent} onReset={reset} />
    </CrmProvider>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Falta el elemento #root.');
createRoot(root).render(<StrictMode><Demo /></StrictMode>);
