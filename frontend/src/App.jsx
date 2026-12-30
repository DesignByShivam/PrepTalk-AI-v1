import React from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Interview from './pages/Interview'
import Dashboard from './pages/Dashboard'
import Onboarding from './pages/Onboarding'
import Settings from './pages/Settings'
import ResumeAnalyzer from './pages/ResumeAnalyzer'
import MockInterview from './pages/GeneralMockInterview'
import CompanyInterview from './pages/CompanyInterview'
import JobInterview from './pages/JobInterview'
import LiveInterview from './pages/LiveInterview'

import AboutUs from './pages/AboutUs'

// Placeholder for other pages to be migrated
// import Signup from './pages/Signup'
// import Interview from './pages/Interview'

import Navbar from './components/Navbar'
import Footer from './components/Footer'
import ProtectedRoute from './components/ProtectedRoute'
import db from './utils/db'
import { wakeBackend } from './utils/api'

function App() {
    const [isReady, setIsReady] = React.useState(false)

    React.useEffect(() => {
        wakeBackend()
        db.ready.then(() => setIsReady(true))
    }, [])

    // Initialize Theme
    React.useEffect(() => {
        const savedTheme = db.getTheme()
        if (savedTheme === 'dark') {
            document.documentElement.classList.add('dark')
        } else {
            document.documentElement.classList.remove('dark')
        }
    }, [])

    if (!isReady) return null // Checking if the user is logged in

    return (
        <Router>
            <Navbar />
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<AboutUs />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Login />} />
                <Route
                    path="/interview"
                    element={
                        <ProtectedRoute>
                            <Interview />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute>
                            <Dashboard />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/onboarding"
                    element={
                        <ProtectedRoute>
                            <Onboarding />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/settings"
                    element={
                        <ProtectedRoute>
                            <Settings />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resume-analyzer"
                    element={
                        <ProtectedRoute>
                            <ResumeAnalyzer />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/mock-interview"
                    element={
                        <ProtectedRoute>
                            <MockInterview />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/company-interview"
                    element={
                        <ProtectedRoute>
                            <CompanyInterview />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/job-interview"
                    element={
                        <ProtectedRoute>
                            <JobInterview />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/live-interview"
                    element={
                        <ProtectedRoute>
                            <LiveInterview />
                        </ProtectedRoute>
                    }
                />
            </Routes>
            <Footer />
        </Router>
    )
}

export default App
