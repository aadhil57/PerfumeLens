import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppProvider } from './contexts/AppContext'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { ToastContainer } from './components/ToastContainer'
import { HomePage } from './pages/HomePage'
import { CataloguePage } from './pages/CataloguePage'
import { ComparePage } from './pages/ComparePage'
import { IdentifyPage } from './pages/IdentifyPage'
import { DashboardPage } from './pages/DashboardPage'
import { IntegrationsPage } from './pages/IntegrationsPage'
import { AuthPage } from './pages/AuthPage'

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#2C221B]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/catalogue" element={<CataloguePage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/identify" element={<IdentifyPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/integrations" element={<IntegrationsPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
          <ToastContainer />
        </div>
      </BrowserRouter>
    </AppProvider>
  )
}
