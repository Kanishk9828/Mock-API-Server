import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { FolderOpen, Box, Sparkles, PlusCircle, Layers, Activity, GitBranch } from 'lucide-react';
import Pagination from '../components/Pagination';
import toast from 'react-hot-toast';

const PROJECTS_PER_PAGE = 9;

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/projects'),
      api.get('/analytics').catch(() => ({ data: null })),
    ])
      .then(([projectsRes, analyticsRes]) => {
        setProjects(projectsRes.data.projects || []);
        setAnalytics(analyticsRes.data);
      })
      .catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-center py-20">
        <div className="inline-block w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-gray-400">Loading dashboard...</p>
      </div>
    );
  }

  const filtered = projects.filter((p) =>
    p.project_name.toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.ceil(filtered.length / PROJECTS_PER_PAGE);
  const paginated = filtered.slice((page - 1) * PROJECTS_PER_PAGE, page * PROJECTS_PER_PAGE);

  const stats = [
    { label: 'Projects', value: analytics?.total_projects ?? projects.length, icon: FolderOpen, color: 'text-violet-400 bg-violet-500/10' },
    { label: 'Modules', value: analytics?.total_modules ?? 0, icon: Layers, color: 'text-blue-400 bg-blue-500/10' },
    { label: 'Mock Calls', value: analytics?.total_mock_calls ?? 0, icon: Activity, color: 'text-green-400 bg-green-500/10' },
    { label: 'Versions', value: analytics?.total_schema_versions ?? 0, icon: GitBranch, color: 'text-amber-400 bg-amber-500/10' },
  ];

  return (
    <div>
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.color}`}>
                <s.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{s.value}</p>
                <p className="text-xs text-gray-500">{s.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-white">Your Projects</h1>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Search projects..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-violet-500 w-48"
          />
          <Link
            to="/register"
            className="flex items-center gap-1.5 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-sm text-white rounded-lg transition-colors"
          >
            <PlusCircle className="w-4 h-4" /> Register
          </Link>
          <Link
            to="/ai-designer"
            className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-sm text-white rounded-lg transition-colors"
          >
            <Sparkles className="w-4 h-4" /> AI Designer
          </Link>
        </div>
      </div>

      {/* Projects */}
      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <FolderOpen className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400 mb-2">{search ? 'No matching projects' : 'No projects yet'}</p>
          <p className="text-sm text-gray-500 mb-4">Register an endpoint or use AI Designer to get started</p>
          <Link to="/ai-designer" className="inline-flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors">
            <Sparkles className="w-4 h-4" /> Create with AI
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginated.map((project) => (
              <Link
                key={project.project_name}
                to={`/project/${project.project_name}`}
                className="group bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-violet-500/50 transition-all"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                    <FolderOpen className="w-5 h-5 text-violet-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-white group-hover:text-violet-300 transition-colors truncate">
                      {project.project_name}
                    </h3>
                    <p className="text-xs text-gray-500">Role: {project.role}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-gray-400">
                  <Box className="w-3.5 h-3.5" />
                  {project.modules?.length || 0} module(s)
                </div>
              </Link>
            ))}
          </div>
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
