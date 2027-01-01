import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import './styles.css'
import './styles/workspace.css'
import './styles/secondary-pages.css'
import App from './App.tsx'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
