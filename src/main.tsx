import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createDemo } from './infrastructure/demo/create-demo';
import { INCIDENT_MODES, type IncidentMode } from './infrastructure/demo/executor';
import { App } from './ui/app';
import { CrmProvider } from './ui/crm-context';
import './ui/styles.css';

/** Único sitio donde se elige la infraestructura. La segunda etapa cambiará createDemo por la API. */
function Demo() {
  const [{ crm, session }, setDemo] = useState(createDemo);
  const [agent, setAgent] = useState(session.agent);
  const [incidentMode, setIncidentMode] = useState(session.incidents);
  const [generation, setGeneration] = useState(0);
  const changeAgent = (name: string) => { session.agent = name; setAgent(name); };
  const changeIncidentMode = (mode: string) => { session.incidents = mode as IncidentMode; setIncidentMode(session.incidents); };
  const reset = () => {
    session.reset();
    const demo = createDemo();
    setDemo(demo);
    setAgent(demo.session.agent);
    setIncidentMode(demo.session.incidents);
    setGeneration(generation + 1);
  };
  return (
    <CrmProvider key={generation} crm={crm} agent={agent}>
      <App demo={{
        agents: session.agents, onAgentChange: changeAgent, incidents: INCIDENT_MODES, incidentMode,
        onIncidentModeChange: changeIncidentMode, onReset: reset,
      }} />
    </CrmProvider>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Falta el elemento #root.');
createRoot(root).render(<StrictMode><Demo /></StrictMode>);
