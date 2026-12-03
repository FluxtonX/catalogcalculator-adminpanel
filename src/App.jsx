import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { DataProvider } from './lib/dataContext'
import Layout from './components/Layout'
import { Login, Splash } from './pages/Login'
import Overview from './pages/Overview'
import Users from './pages/Users'
import Reports from './pages/Reports'
import Extractions from './pages/Extractions'
import Leads from './pages/Leads'
import Lookups from './pages/Lookups'

function Gate() {
  const { session } = useAuth()
  if (session === undefined) return <Splash />
  if (!session) return <Login />

  return (
    <DataProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="users" element={<Users />} />
          <Route path="reports" element={<Reports />} />
          <Route path="extractions" element={<Extractions />} />
          <Route path="leads" element={<Leads />} />
          <Route path="lookups" element={<Lookups />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </DataProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AuthProvider>
  )
}
