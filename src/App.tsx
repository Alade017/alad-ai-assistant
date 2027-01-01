import { Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { LandingPage } from './pages/LandingPage'
import { Assistant } from './pages/Assistant'
import { Dashboard } from './pages/Dashboard'
import { Tasks } from './pages/Tasks'
import { Reminders } from './pages/Reminders'
import { Notes } from './pages/Notes'
import { Calendar } from './pages/Calendar'
import { Files } from './pages/Files'
import { DeveloperTools } from './pages/DeveloperTools'
import { Settings } from './pages/Settings'
import { Conversations } from './pages/Conversations'
import { Memory } from './pages/Memory'
import { AuthPage } from './pages/AuthPage'

function WorkspaceRoutes() {
  return (
    <AppShell>
      <Routes>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/reminders" element={<Reminders />} />
        <Route path="/notes" element={<Notes />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/files" element={<Files />} />
        <Route path="/developer" element={<DeveloperTools />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/conversations" element={<Conversations />} />
        <Route path="/memory" element={<Memory />} />
        <Route path="*" element={<PlaceholderPage />} />
      </Routes>
    </AppShell>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/sign-in" element={<AuthPage mode="sign-in" />} />
      <Route path="/sign-up" element={<AuthPage mode="sign-up" />} />
      <Route path="/*" element={<WorkspaceRoutes />} />
    </Routes>
  )
}

export default App
