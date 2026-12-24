import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import ProjectDetail from './pages/ProjectDetail';
import ModuleDetail from './pages/ModuleDetail';
import AIDesigner from './pages/AIDesigner';
import Register from './pages/Register';
import TeamManagement from './pages/TeamManagement';
import SchemaGenerator from './pages/SchemaGenerator';
import OpenAPIImport from './pages/OpenAPIImport';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" />;
}

function PublicRoute({ children }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Navigate to="/" /> : children;
}

export default function App() {
  return (
    <ErrorBoundary>
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            success: { iconTheme: { primary: '#5fd08a', secondary: '#0d1f14' } },
            style: { background: '#29292c', color: '#ededed', border: '1px solid #3a3a3e', fontSize: 14 },
          }}
        />
        <Routes>
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />
          <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/project/:projectName" element={<ProjectDetail />} />
            <Route path="/project/:projectName/module/:moduleName" element={<ModuleDetail />} />
            <Route path="/project/:projectName/team" element={<TeamManagement />} />
            <Route path="/ai-designer" element={<AIDesigner />} />
            <Route path="/register" element={<Register />} />
            <Route path="/schema-generator" element={<SchemaGenerator />} />
            <Route path="/import" element={<OpenAPIImport />} />
          </Route>
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}
