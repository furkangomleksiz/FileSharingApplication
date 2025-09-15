import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from '@/stores/authStore';
import HomePage from '@/pages/HomePage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import RoomPage from '@/pages/RoomPage';

function App() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  return (
    <Router>
      <div className="min-h-screen bg-slate-50">
        <Routes>
          <Route 
            path="/" 
            element={
              isAuthenticated ? <HomePage /> : <Navigate to="/login" replace />
            } 
          />
          <Route 
            path="/login" 
            element={
              !isAuthenticated ? <LoginPage /> : <Navigate to="/" replace />
            } 
          />
          <Route 
            path="/register" 
            element={
              !isAuthenticated ? <RegisterPage /> : <Navigate to="/" replace />
            } 
          />
          <Route 
            path="/room/:code" 
            element={
              isAuthenticated ? <RoomPage /> : <Navigate to="/login" replace />
            } 
          />
        </Routes>
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
          }}
        />
      </div>
    </Router>
  );
}

export default App;
