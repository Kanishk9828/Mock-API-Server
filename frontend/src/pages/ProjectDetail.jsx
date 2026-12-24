import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { Trash2, Pencil, ArrowLeft, Users, Download } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import CopyButton from '../components/CopyButton';
import Route from '../components/Route';
import toast from 'react-hot-toast';
import { errorText, mockUrl } from '../lib/api';

export default function ProjectDetail() {
  const { projectName } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const [deleteModal, setDeleteModal] = useState({ open: false, type: null, name: null });
  const [actionLoading, setActionLoading] = useState(false);

  const fetchProject = () => {
    api.get(`/project/${projectName}`)
      .then((res) => setProject(res.data))
      .catch(() => toast.error('Failed to load project'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchProject(); }, [projectName]);

  const handleDelete = async () => {
    setActionLoading(true);
    try {
      await api.delete(`/project/${projectName}`);
      toast.success('Project deleted');
      navigate('/');
    } catch (err) {
      toast.error(errorText(err, 'Delete failed'));
    } finally {
      setActionLoading(false);
      setDeleteModal({ open: false, type: null, name: null });
    }
  };

  const handleRename = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setActionLoading(true);
    try {
      await api.put(`/project/${projectName}`, { project_name: newName.trim() });
      toast.success('Project renamed');
      navigate(`/project/${newName.trim()}`);
    } catch (err) {
      toast.error(errorText(err, 'Rename failed'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteModule = async () => {
    setActionLoading(true);
    try {
      await api.delete(`/project/${projectName}/module/${deleteModal.name}`);
      toast.success('Endpoint deleted');
      fetchProject();
    } catch (err) {
      toast.error(errorText(err, 'Delete failed'));
    } finally {
      setActionLoading(false);
      setDeleteModal({ open: false, type: null, name: null });
    }
  };

  if (loading) {
    return (
      <div className="text-center py-20">
        <div className="inline-block w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full motion-safe:animate-spin mb-4" />
        <p className="text-gray-400">Loading</p>
      </div>
    );
  }
  if (!project) return <div className="text-center py-20 text-gray-400">Project not found</div>;

  return (
    <div>
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-white mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Projects
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          {renaming ? (
            <form onSubmit={handleRename} className="flex items-center gap-2">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="px-3 py-1.5 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                autoFocus
              />
              <button type="submit" disabled={actionLoading} className="px-3 py-1.5 bg-accent text-accent-ink text-sm rounded-lg disabled:opacity-50">Save</button>
              <button type="button" onClick={() => setRenaming(false)} className="px-3 py-1.5 text-gray-400 text-sm">Cancel</button>
            </form>
          ) : (
            <h1 className="text-2xl font-medium text-white">{project.project_name}</h1>
          )}
          <p className="text-sm text-gray-500 mt-1">You are {project.role} here</p>
        </div>
        {project.role === 'admin' && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={async () => {
                try {
                  const res = await api.get(`/project/${projectName}/export/openapi`);
                  const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${projectName}_openapi.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  toast.success('OpenAPI spec downloaded');
                } catch { toast.error('Export failed'); }
              }}
              className="flex items-center gap-1 px-3 py-2 text-sm bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Export OpenAPI
            </button>
            <Link
              to={`/project/${projectName}/team`}
              className="flex items-center gap-1 px-3 py-2 text-sm bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors"
            >
              <Users className="w-3.5 h-3.5" /> Team
            </Link>
            <button
              onClick={() => { setRenaming(true); setNewName(project.project_name); }}
              className="flex items-center gap-1 px-3 py-2 text-sm bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" /> Rename
            </button>
            <button
              onClick={() => setDeleteModal({ open: true, type: 'project', name: projectName })}
              className="flex items-center gap-1 px-3 py-2 text-sm bg-red-900/50 hover:bg-red-800/50 text-red-300 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        )}
      </div>

      {project.modules?.length === 0 ? (
        <div className="text-center py-16 text-gray-500">No endpoints in this project yet</div>
      ) : (
        <div className="grid gap-3">
          {project.modules?.map((mod) => (
            <div key={mod.module_name} className="flex items-center justify-between bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors">
              <Link
                to={`/project/${projectName}/module/${mod.module_name}`}
                className="flex items-center gap-3 flex-1 min-w-0"
              >
                <Route endpoint={mod.module_name} className="flex-1" />
                <span className="hidden text-[13px] text-gray-500 sm:block">{new Date(mod.created_at).toLocaleDateString()}</span>
              </Link>
              <div className="flex items-center gap-2 ml-2">
                <CopyButton text={mockUrl(projectName, mod.module_name)} />
                {project.role === 'admin' && (
                  <button
                    onClick={() => setDeleteModal({ open: true, type: 'module', name: mod.module_name })}
                    aria-label={`Delete ${mod.module_name}`}
                    className="grid h-11 w-11 place-items-center rounded-lg text-gray-500 transition-colors hover:text-red-400 lg:h-9 lg:w-9"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={deleteModal.open}
        title={deleteModal.type === 'project' ? 'Delete project' : 'Delete endpoint'}
        message={
          deleteModal.type === 'project'
            ? `Are you sure you want to delete "${projectName}" and all its endpoints? This cannot be undone.`
            : `Are you sure you want to delete endpoint "${deleteModal.name}"? This cannot be undone.`
        }
        confirmLabel="Delete"
        onConfirm={deleteModal.type === 'project' ? handleDelete : handleDeleteModule}
        onCancel={() => setDeleteModal({ open: false, type: null, name: null })}
      />
    </div>
  );
}
