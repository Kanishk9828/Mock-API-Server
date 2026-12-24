import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import Count from '../components/Count';
import Route from '../components/Route';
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
        <div className="inline-block w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full motion-safe:animate-spin mb-4" />
        <p className="text-gray-400">Loading</p>
      </div>
    );
  }

  const filtered = projects.filter((p) =>
    p.project_name.toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.ceil(filtered.length / PROJECTS_PER_PAGE);
  const paginated = filtered.slice((page - 1) * PROJECTS_PER_PAGE, page * PROJECTS_PER_PAGE);

  const stats = [
    ['Projects', analytics?.total_projects ?? projects.length],
    ['Endpoints', analytics?.total_modules ?? 0],
    ['Mock calls', analytics?.total_mock_calls ?? 0],
    ['Schema versions', analytics?.total_schema_versions ?? 0],
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[28px] leading-8 font-medium text-white">Projects</h1>
        <div className="flex gap-2">
          <Link to="/ai-designer" className="flex h-11 items-center rounded-lg border border-gray-800 px-4 text-sm text-gray-200 transition-colors hover:bg-gray-900 lg:h-9">Design an API</Link>
          <Link to="/register" className="flex h-11 items-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hi lg:h-9">New endpoint</Link>
        </div>
      </div>

      <dl className="mb-10 grid grid-cols-2 gap-y-6 border-y border-gray-800 py-5 lg:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] leading-5 text-gray-500">{label}</dt>
            <dd className="text-[28px] leading-9 font-medium tabular-nums text-white"><Count to={value} /></dd>
          </div>
        ))}
      </dl>

      {projects.length > PROJECTS_PER_PAGE && (
        <input
          type="search"
          aria-label="Search projects"
          placeholder="Search projects"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="mb-4 h-11 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 text-sm text-white placeholder-gray-500 sm:w-72 lg:h-9"
        />
      )}

      {/* Projects */}
      {filtered.length === 0 ? (
        <div className="py-16">
          <h2 className="mb-1 text-lg font-medium text-white">{search ? 'No project matches that' : 'Make your first mock'}</h2>
          <p className="mb-6 max-w-md text-sm leading-6 text-gray-400">
            {search ? 'Try part of the name.' : 'Describe the response your frontend needs and MockVerse answers with realistic data, before the backend exists.'}
          </p>
          {!search && <Link to="/register" className="inline-flex h-11 items-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hi lg:h-9">New endpoint</Link>}
        </div>
      ) : (
        <>
          <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {paginated.map((project) => {
              const modules = project.modules || [];
              return (
                <Link key={project.project_name} to={`/project/${encodeURIComponent(project.project_name)}`} className="flex flex-col rounded-xl border border-gray-800 bg-gray-900 p-5 transition-colors hover:border-gray-700">
                  <div className="mb-4 flex items-baseline justify-between gap-3">
                    <h2 className="truncate font-medium text-white">{project.project_name}</h2>
                    <span className="text-[13px] text-gray-500">{project.role}</span>
                  </div>
                  <div className="space-y-1">
                    {modules.slice(0, 3).map((m) => <Route key={m.module_name} endpoint={m.module_name} />)}
                    {modules.length === 0 && <p className="text-[13px] leading-5 text-gray-500">No endpoints yet</p>}
                  </div>
                  {modules.length > 3 && <p className="mt-2 text-[13px] leading-5 text-gray-500">{modules.length - 3} more</p>}
                </Link>
              );
            })}
          </div>
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
