import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { readNavbarLanguage } from './services/navbarLanguage'
import './styles/global.css'
import './styles/redesign-a.css'
import './styles/redesign-b.css'
import './styles/redesign-c.css'
import './styles/homepage-top.css'
import './styles/homepage-final.css'
import './styles/game-account-public.css'
import './styles/auth-modal.css'
import './styles/verify-email.css'
import './styles/commerce.css'
import './styles/via-login-flow.css'
import './styles/homepage-slider.css'
import './styles/flash-sale-adaptive.css'
import './styles/navbar-search-dropdown.css'
import './styles/homepage-responsive.css'
import './styles/navbar-account.css'
import './styles/catalog-design.css'
import './styles/loading-button.css'

document.documentElement.lang = readNavbarLanguage()
window.addEventListener('storage', () => { document.documentElement.lang = readNavbarLanguage() })

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
