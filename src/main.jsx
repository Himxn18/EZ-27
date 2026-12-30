import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { initPerfMode } from './perf.js'
import Root from './Root.jsx'

initPerfMode()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
