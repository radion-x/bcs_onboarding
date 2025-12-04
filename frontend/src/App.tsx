import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import Layout from './components/Layout'
import Welcome from './pages/Welcome'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import VehicleSelection from './pages/VehicleSelection'
import BookingForm from './pages/BookingForm'
import Onboarding from './pages/Onboarding'
import Payment from './pages/Payment'
import Support from './pages/Support'
import Admin from './pages/Admin'
import LoadingSpinner from './components/LoadingSpinner'

function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/" element={!user ? <Welcome /> : <Navigate to="/dashboard" />} />
      <Route path="/auth/*" element={!user ? <Auth /> : <Navigate to="/dashboard" />} />
      
      {user && (
        <Route path="/*" element={<Layout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="vehicles" element={<VehicleSelection />} />
          <Route path="booking" element={<BookingForm />} />
          <Route path="onboarding/*" element={<Onboarding />} />
          <Route path="payment" element={<Payment />} />
          <Route path="support" element={<Support />} />
          {user.role === 'admin' && (
            <Route path="admin/*" element={<Admin />} />
          )}
        </Route>
      )}
      
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}

export default App
