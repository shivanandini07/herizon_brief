import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { ThemeProvider } from './context/ThemeContext'
import Site from './layouts/Site'
import Landing from './pages/Landing'
import Workspace from './pages/Workspace'
import Result from './pages/Result'
import History from './pages/History'
import Settings from './pages/Settings'
import './styles/index.css'

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route element={<Site />}>
            <Route path="/" element={<Landing />} />
            <Route path="/app" element={<Workspace />} />
            <Route path="/result/:id" element={<Result />} />
            <Route path="/project/:id" element={<Result />} />
            <Route path="/history" element={<History />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Landing />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  </ThemeProvider>
)
