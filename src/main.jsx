import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { RegisterHost, Status } from './Register.jsx'
import { Admin } from './Admin.jsx'

const q = new URLSearchParams(location.search)
const isAdminRoute = q.has('admin') || location.pathname.replace(/\/+$/, '') === '/admin'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdminRoute ? <Admin /> : q.has('reg') ? <Status /> : <><App /><RegisterHost /></>}
  </StrictMode>,
)
