import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { listenForInstall } from './lib/install'

listenForInstall()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Vercel's visitor counts and page speed measurements (only active on the deployed site). */}
    <Analytics />
    <SpeedInsights />
  </StrictMode>,
)
