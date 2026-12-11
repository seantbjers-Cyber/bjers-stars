import React from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { StoreProvider } from './data/store.jsx'
import { EMBED, MISCONFIGURED, WEB } from './config.js'
import { getDevice } from './data/device.js'
import { PairScreen } from './surfaces/Pair.jsx'
import { TreehouseHandoff } from './surfaces/Embed.jsx'
import App from './App.jsx'

const dev = WEB && !EMBED ? getDevice() : null
const app = (
  <StoreProvider>
    <App />
  </StoreProvider>
)

createRoot(document.getElementById('root')).render(
  MISCONFIGURED
    ? <div className="pair"><div className="pair-card"><h1>Settings missing</h1><p>This copy of the app was built without its database settings, so nothing would be shared between devices. It needs to be rebuilt.</p></div></div>
    : EMBED
    ? <TreehouseHandoff>{app}</TreehouseHandoff>
    : WEB && !(dev && dev.key)
    ? <PairScreen />
    : app,
)
