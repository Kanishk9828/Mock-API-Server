import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import { ArrowLeft, Users, UserPlus, Trash2, Shield } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import toast from 'react-hot-toast';

const ROLES = ['admin', 'maintainer', 'reader'];

export default function TeamManagement() {
  const { projectName } = useParams();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState('reader');
  const [adding, setAdding] = useState(false);
  const [removeModal, setRemoveModal] = useState({ open: false, userId: null, mail: null });

  const fetchTeam = () => {
    api.get(`/project/${projectName}/team`)
      .then((res) => setMembers(res.data.members || []))
      .catch(() => toast.error('Failed to load team'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchTeam(); }, [projectName]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setAdding(true);
    try {
      await api.post(`/project/${projectName}/team`, { mail: newEmail, role: newRole });
      toast.success(`Added ${newEmail} as ${newRole}`);
      setNewEmail('');
      setNewRole('reader');
      setShowAdd(false);
      fetchTeam();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to add member');
    } finally {
      setAdding(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      const member = members.find((m) => m.user_id === userId);
      await api.put(`/project/${projectName}/team/${userId}`, { mail: member.mail, role: newRole });
      toast.success('Role updated');
      fetchTeam();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update role');
    }
  };

  const handleRemove = async () => {
    try {
      await api.delete(`/project/${projectName}/team/${removeModal.userId}`);
      toast.success('Member removed');
      fetchTeam();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to remove member');
    } finally {
      setRemoveModal({ open: false, userId: null, mail: null });
    }
  };

  const roleColors = {
    admin: 'bg-red-900/50 text-red-300',
    maintainer: 'bg-amber-900/50 text-amber-300',
    reader: 'bg-blue-900/50 text-blue-300',
  };

  if (loading) {
    return (
      <div className="text-center py-20">
        <div className="inline-block w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-gray-400">Loading team...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <Link to={`/project/${projectName}`} className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-white mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to {projectName}
      </Link>

      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
            <Users className="w-5 h-5 text-violet-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Team</h1>
            <p className="text-sm text-gray-400">{members.length} member(s) in {projectName}</p>
          </div>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-sm text-white rounded-lg transition-colors"
        >
          <UserPlus className="w-4 h-4" /> Add Member
        </button>
      </div>

      {/* Add member form */}
      {showAdd && (
        <form onSubmit={handleAdd} className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
          <h3 className="text-sm font-medium text-white mb-3">Add Team Member</h3>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
              placeholder="user@example.com"
              className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={adding}
              className="px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
            >
              {adding ? 'Adding...' : 'Add'}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">User must have a MockVerse account to be added.</p>
        </form>
      )}

      {/* Members list */}
      <div className="space-y-2">
        {members.map((member) => (
          <div key={member.user_id} className="flex items-center justify-between bg-gray-900 border border-gray-800 rounded-xl p-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-full bg-gray-800 flex items-center justify-center text-sm font-medium text-violet-400 flex-shrink-0">
                {member.mail.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm text-white truncate">{member.mail}</p>
                {member.joined_at && (
                  <p className="text-xs text-gray-500">Joined {new Date(member.joined_at).toLocaleDateString()}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 ml-4">
              <select
                value={member.role}
                onChange={(e) => handleRoleChange(member.user_id, e.target.value)}
                className={`text-xs font-medium px-2 py-1 rounded-lg border-0 focus:outline-none focus:ring-2 focus:ring-violet-500 cursor-pointer ${roleColors[member.role] || 'bg-gray-800 text-gray-300'}`}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
                ))}
              </select>
              <button
                onClick={() => setRemoveModal({ open: true, userId: member.user_id, mail: member.mail })}
                className="p-1.5 text-gray-500 hover:text-red-400 transition-colors"
                title="Remove member"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Role legend */}
      <div className="mt-8 bg-gray-900/50 border border-gray-800 rounded-xl p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-1.5">
          <Shield className="w-4 h-4" /> Role Permissions
        </h3>
        <div className="grid gap-2 text-xs text-gray-400">
          <div><span className="text-red-300 font-medium">Admin</span> - Full access: manage team, delete project/modules, edit schemas, generate mocks</div>
          <div><span className="text-amber-300 font-medium">Maintainer</span> - Edit schemas, generate mocks, view history</div>
          <div><span className="text-blue-300 font-medium">Reader</span> - View schemas, generate mocks, view history</div>
        </div>
      </div>

      <ConfirmModal
        isOpen={removeModal.open}
        title="Remove Team Member"
        message={`Are you sure you want to remove "${removeModal.mail}" from this project?`}
        confirmLabel="Remove"
        onConfirm={handleRemove}
        onCancel={() => setRemoveModal({ open: false, userId: null, mail: null })}
      />
    </div>
  );
}
