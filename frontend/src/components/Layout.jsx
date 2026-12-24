import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { Braces, FolderOpen, LogOut, Menu, PenLine, Plus, Upload, X } from 'lucide-react';

const LINKS = [
  { to: '/', icon: FolderOpen, label: 'Projects' },
  { to: '/register', icon: Plus, label: 'New endpoint' },
  { to: '/ai-designer', icon: PenLine, label: 'Design an API' },
  { to: '/schema-generator', icon: Braces, label: 'Schema from a sample' },
  { to: '/import', icon: Upload, label: 'Import OpenAPI' },
];

export default function Layout() {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [ai, setAi] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    const load = () => api.get('/ai-status').then((r) => setAi(r.data)).catch(() => {});
    load();
    window.addEventListener('ai-used', load);
    return () => window.removeEventListener('ai-used', load);
  }, [isAuthenticated]);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <header className="flex h-14 items-center justify-between border-b border-gray-800 px-4 lg:hidden">
        <Link to="/" className="font-medium text-white">MockVerse</Link>
        <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu" className="grid h-11 w-11 place-items-center text-gray-400 hover:text-white">
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </header>

      <aside className={`${open ? 'flex' : 'hidden'} flex-col border-b border-gray-800 bg-[#0f0f10] p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:border-b-0 lg:border-r`}>
        <Link to="/" className="mb-6 hidden px-3 pt-2 text-[17px] font-medium text-white lg:block">MockVerse</Link>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `flex h-11 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors lg:h-9 ${isActive ? 'bg-gray-800 text-white' : 'text-gray-400 hover:bg-gray-900 hover:text-white'}`}
            >
              <link.icon size={16} aria-hidden="true" /> {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-6 border-t border-gray-800 px-3 pt-4 text-[13px] leading-5 text-gray-500 lg:mt-auto">
          {ai && (
            <p className="mb-4">
              {ai.enabled ? <><span className="tabular-nums text-gray-200">{ai.remaining}</span> of {ai.daily_limit} AI calls left today</> : 'AI is off. Mocks are generated from your schema.'}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="truncate" title={user?.mail}>{user?.mail}</span>
            <button onClick={async () => { await logout(); navigate('/login'); }} aria-label="Log out" title="Log out" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-gray-900 hover:text-white lg:h-9 lg:w-9">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-8 lg:px-8">
        <div key={pathname} className="page-in mx-auto max-w-[1200px]"><Outlet /></div>
      </main>
    </div>
  );
}
