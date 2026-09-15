import { useState } from 'react';
import { Link, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogOut, Zap, FolderOpen, PlusCircle, Sparkles, FileJson, Upload, Menu, X } from 'lucide-react';

export default function Layout() {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (!isAuthenticated) {
    navigate('/login');
    return null;
  }

  const navLinks = [
    { to: '/', icon: <FolderOpen className="w-4 h-4" />, label: 'Projects' },
    { to: '/register', icon: <PlusCircle className="w-4 h-4" />, label: 'Register' },
    { to: '/ai-designer', icon: <Sparkles className="w-4 h-4" />, label: 'AI Designer' },
    { to: '/schema-generator', icon: <FileJson className="w-4 h-4" />, label: 'Schema Gen' },
    { to: '/import', icon: <Upload className="w-4 h-4" />, label: 'Import' },
  ];

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <nav className="border-b border-gray-800 bg-gray-900/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-8">
              <Link to="/" className="flex items-center gap-2 text-lg font-bold text-white">
                <Zap className="w-5 h-5 text-violet-400" />
                MockVerse
              </Link>
              <div className="hidden sm:flex items-center gap-1">
                {navLinks.map((link) => (
                  <NavLink key={link.to} to={link.to} icon={link.icon}>{link.label}</NavLink>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="hidden sm:block text-sm text-gray-400 max-w-[200px] truncate">{user?.mail}</span>
              <button
                onClick={handleLogout}
                className="hidden sm:flex items-center gap-1 text-sm text-gray-400 hover:text-white transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="sm:hidden p-2 text-gray-400 hover:text-white transition-colors"
              >
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="sm:hidden border-t border-gray-800 bg-gray-900 px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
              >
                {link.icon}
                {link.label}
              </Link>
            ))}
            <div className="border-t border-gray-800 pt-3 mt-2">
              <p className="px-3 text-sm text-gray-500 truncate mb-2">{user?.mail}</p>
              <button
                onClick={() => { setMenuOpen(false); handleLogout(); }}
                className="flex items-center gap-2 w-full px-3 py-2.5 rounded-lg text-sm text-red-400 hover:bg-gray-800 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        )}
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}

function NavLink({ to, icon, children }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-1.5 px-3 py-2 rounded-md text-sm text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
    >
      {icon}
      {children}
    </Link>
  );
}
