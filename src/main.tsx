import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import './ui/style.css'

void navigator.storage?.persist?.()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
