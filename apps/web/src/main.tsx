import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import '@veil/ui/styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './app/app.css';
import './app/match.css';
import './app/world.css';
import './app/mission.css';
import './app/menu.css';
import { GameClient } from './net/game-client';
import { SERVER_URL } from './net/server-url';
import { refreshAccount } from './state/account.store';

const client = new GameClient(SERVER_URL);
void client.restore();
void refreshAccount();

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root ausente');
createRoot(root).render(
  <StrictMode>
    <App client={client} />
  </StrictMode>,
);
