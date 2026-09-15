import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import { ArrowLeft, Play, Clock, GitBranch, RotateCcw, Save, AlertTriangle, Shield } from 'lucide-react';
import JsonEditor from '../components/JsonEditor';
import CopyButton from '../components/CopyButton';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import toast from 'react-hot-toast';

const HISTORY_PER_PAGE = 10;

export default function ModuleDetail() {
  const { projectName, moduleName } = useParams();
  const [module, setModule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('schema');

  // Schema editors
  const [schemaText, setSchemaText] = useState('');
  const [errorSchemasText, setErrorSchemasText] = useState('{}');
  const [requestSchemaText, setRequestSchemaText] = useState('');
  const [saving, setSaving] = useState(false);

  // Mock tester
  const [mockInput, setMockInput] = useState('{}');
  const [mockStatusCode, setMockStatusCode] = useState(200);
  const [mockResult, setMockResult] = useState(null);
  const [mockError, setMockError] = useState(null);
  const [mocking, setMocking] = useState(false);

  // History & Versions
  const [history, setHistory] = useState([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [versions, setVersions] = useState([]);
  const [rollbackModal, setRollbackModal] = useState({ open: false, version: null });

  const mockUrl = `/mockserver/mock/${projectName}/${moduleName}`;

  const fetchModule = () => {
    api.get(`/project/${projectName}/module/${moduleName}`)
      .then((res) => {
        setModule(res.data);
        setSchemaText(JSON.stringify(res.data.response_schema, null, 2));
        setErrorSchemasText(JSON.stringify(res.data.error_schemas || {}, null, 2));
        setRequestSchemaText(JSON.stringify(res.data.request_schema || {}, null, 2));
      })
      .catch(() => toast.error('Failed to load module'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchModule(); }, [projectName, moduleName]);

  useEffect(() => {
    if (tab === 'history') {
      api.get(`/project/${projectName}/module/${moduleName}/history?limit=100`)
        .then((res) => setHistory(res.data.history || []))
        .catch(() => toast.error('Failed to load history'));
    } else if (tab === 'versions') {
      api.get(`/project/${projectName}/module/${moduleName}/versions`)
        .then((res) => setVersions(res.data.versions || []))
        .catch(() => toast.error('Failed to load versions'));
    }
  }, [tab, projectName, moduleName]);

  const handleSaveSchema = async () => {
    setSaving(true);
    try {
      const body = {};
      if (tab === 'schema') {
        body.response_schema = JSON.parse(schemaText);
      } else if (tab === 'errors') {
        body.error_schemas = JSON.parse(errorSchemasText);
      } else if (tab === 'request') {
        const parsed = JSON.parse(requestSchemaText);
        body.request_schema = Object.keys(parsed).length > 0 ? parsed : null;
      }
      await api.put(`/project/${projectName}/module/${moduleName}`, body);
      toast.success('Schema updated');
      fetchModule();
    } catch (err) {
      if (err instanceof SyntaxError) {
        toast.error('Invalid JSON');
      } else {
        toast.error(err.response?.data?.detail || 'Update failed');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleMock = async () => {
    setMocking(true);
    setMockResult(null);
    setMockError(null);
    try {
      const input = JSON.parse(mockInput);
      const res = await api.post(`/mock/${projectName}/${moduleName}`, {
        status_code: mockStatusCode,
        input,
      });
      setMockResult({ data: res.data, status: mockStatusCode });
    } catch (err) {
      if (err instanceof SyntaxError) {
        toast.error('Invalid JSON input');
      } else if (err.response) {
        setMockError({
          status: err.response.status,
          data: err.response.data,
        });
      } else {
        toast.error('Mock generation failed');
      }
    } finally {
      setMocking(false);
    }
  };

  const handleRollback = async () => {
    const ver = rollbackModal.version;
    try {
      await api.post(`/project/${projectName}/module/${moduleName}/rollback/${ver}`);
      toast.success(`Rolled back to version ${ver}`);
      fetchModule();
      setTab('schema');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Rollback failed');
    } finally {
      setRollbackModal({ open: false, version: null });
    }
  };

  if (loading) {
    return (
      <div className="text-center py-20">
        <div className="inline-block w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-gray-400">Loading...</p>
      </div>
    );
  }
  if (!module) return <div className="text-center py-20 text-gray-400">Module not found</div>;

  const hasErrorSchemas = module.error_schemas && Object.keys(module.error_schemas).length > 0;
  const hasRequestSchema = module.request_schema && Object.keys(module.request_schema).length > 0;

  const tabs = [
    { id: 'schema', label: 'Response Schema', icon: <GitBranch className="w-4 h-4" /> },
    { id: 'errors', label: `Error Schemas${hasErrorSchemas ? ` (${Object.keys(module.error_schemas).length})` : ''}`, icon: <AlertTriangle className="w-4 h-4" /> },
    { id: 'request', label: `Request Schema${hasRequestSchema ? ' ✓' : ''}`, icon: <Shield className="w-4 h-4" /> },
    { id: 'mock', label: 'Mock Tester', icon: <Play className="w-4 h-4" /> },
    { id: 'history', label: 'History', icon: <Clock className="w-4 h-4" /> },
    { id: 'versions', label: 'Versions', icon: <RotateCcw className="w-4 h-4" /> },
  ];

  const paginatedHistory = history.slice(
    (historyPage - 1) * HISTORY_PER_PAGE,
    historyPage * HISTORY_PER_PAGE
  );
  const historyTotalPages = Math.ceil(history.length / HISTORY_PER_PAGE);

  return (
    <div>
      <Link to={`/project/${projectName}`} className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-white mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to {projectName}
      </Link>

      <h1 className="text-2xl font-bold text-white mb-1">{moduleName}</h1>
      <div className="flex items-center gap-2 mb-6">
        <p className="text-sm text-gray-500">
          Mock URL: <code className="text-violet-400">{mockUrl}</code>
        </p>
        <CopyButton text={mockUrl} />
      </div>

      <div className="flex gap-1 mb-6 border-b border-gray-800 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'border-violet-500 text-white'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Response Schema Tab */}
      {tab === 'schema' && (
        <div>
          <p className="text-sm text-gray-500 mb-3">The main response schema for status code 200. LLM generates data matching this structure.</p>
          <JsonEditor value={schemaText} onChange={setSchemaText} minHeight="400px" />
          <button
            onClick={handleSaveSchema}
            disabled={saving}
            className="mt-3 flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Response Schema'}
          </button>
        </div>
      )}

      {/* Error Schemas Tab */}
      {tab === 'errors' && (
        <div>
          <p className="text-sm text-gray-500 mb-3">
            Define response schemas per error status code. When mocking with that code, LLM generates data from the error schema instead of returning a generic message.
          </p>
          <p className="text-xs text-gray-600 mb-3 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
            Format: <code>{`{"400": {"error": {"type":"string"}, "message": {"type":"string"}}, "404": {...}}`}</code>
          </p>
          <JsonEditor value={errorSchemasText} onChange={setErrorSchemasText} minHeight="350px" />
          <button
            onClick={handleSaveSchema}
            disabled={saving}
            className="mt-3 flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Error Schemas'}
          </button>
        </div>
      )}

      {/* Request Schema Tab */}
      {tab === 'request' && (
        <div>
          <p className="text-sm text-gray-500 mb-3">
            Define the expected input schema. When set, mock requests are validated against this schema — invalid requests are rejected with helpful error messages.
          </p>
          <p className="text-xs text-gray-600 mb-3 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
            Format: <code>{`{"required": ["userId"], "properties": {"userId": {"type": "string"}, "limit": {"type": "number"}}}`}</code>
            — or use the same field format as response schemas. Set to <code>{`{}`}</code> to disable validation.
          </p>
          <JsonEditor value={requestSchemaText} onChange={setRequestSchemaText} minHeight="300px" />
          <button
            onClick={handleSaveSchema}
            disabled={saving}
            className="mt-3 flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Request Schema'}
          </button>
        </div>
      )}

      {/* Mock Tester Tab */}
      {tab === 'mock' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-300 mb-2">Request Input (JSON)</label>
              <JsonEditor value={mockInput} onChange={setMockInput} minHeight="180px" />
            </div>
            <div className="sm:w-48">
              <label className="block text-sm font-medium text-gray-300 mb-2">Status Code</label>
              <select
                value={mockStatusCode}
                onChange={(e) => setMockStatusCode(Number(e.target.value))}
                className="w-full px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                <option value={200}>200 - OK</option>
                <option value={400}>400 - Bad Request</option>
                <option value={401}>401 - Unauthorized</option>
                <option value={403}>403 - Forbidden</option>
                <option value={404}>404 - Not Found</option>
                <option value={409}>409 - Conflict</option>
                <option value={422}>422 - Unprocessable</option>
                <option value={500}>500 - Server Error</option>
                <option value={502}>502 - Bad Gateway</option>
                <option value={503}>503 - Unavailable</option>
              </select>
              <p className="mt-2 text-xs text-gray-500">
                {mockStatusCode === 200
                  ? 'Calls Claude AI with response schema + validation.'
                  : hasErrorSchemas && module.error_schemas[String(mockStatusCode)]
                    ? 'Error schema defined — LLM will generate error response.'
                    : 'No error schema — returns default error message.'}
              </p>
            </div>
          </div>
          <button
            onClick={handleMock}
            disabled={mocking}
            className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
          >
            <Play className="w-4 h-4" /> {mocking ? 'Generating...' : 'Generate Mock'}
          </button>
          {mockResult && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-300">Mock Response</label>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-green-900/50 text-green-300">{mockResult.status}</span>
                </div>
                <CopyButton text={JSON.stringify(mockResult.data, null, 2)} />
              </div>
              <pre className="p-4 bg-gray-900 border border-gray-800 rounded-xl text-sm text-green-300 font-mono overflow-x-auto max-h-[500px] overflow-y-auto">
                {JSON.stringify(mockResult.data, null, 2)}
              </pre>
            </div>
          )}
          {mockError && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-300">Error Response</label>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-red-900/50 text-red-300">{mockError.status}</span>
                </div>
                <CopyButton text={JSON.stringify(mockError.data, null, 2)} />
              </div>
              <pre className="p-4 bg-gray-900 border border-red-900/50 rounded-xl text-sm text-red-300 font-mono overflow-x-auto max-h-[500px] overflow-y-auto">
                {JSON.stringify(mockError.data, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {tab === 'history' && (
        <div className="space-y-3">
          {history.length === 0 ? (
            <p className="text-gray-500 text-center py-10">No mock response history yet</p>
          ) : (
            <>
              {paginatedHistory.map((entry, i) => (
                <div key={entry.log_id || i} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-gray-500">{new Date(entry.created_at).toLocaleString()}</span>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                      entry.status_code === 200 ? 'bg-green-900/50 text-green-300' : 'bg-red-900/50 text-red-300'
                    }`}>
                      {entry.status_code}
                    </span>
                  </div>
                  <details className="text-sm">
                    <summary className="text-gray-400 cursor-pointer hover:text-gray-200">View response</summary>
                    <div className="relative mt-2">
                      <CopyButton text={JSON.stringify(entry.response_output, null, 2)} className="absolute top-2 right-2" />
                      <pre className="p-3 bg-gray-950 rounded-lg text-sm text-gray-300 font-mono overflow-x-auto max-h-[300px] overflow-y-auto">
                        {JSON.stringify(entry.response_output, null, 2)}
                      </pre>
                    </div>
                  </details>
                </div>
              ))}
              <Pagination currentPage={historyPage} totalPages={historyTotalPages} onPageChange={setHistoryPage} />
            </>
          )}
        </div>
      )}

      {/* Versions Tab */}
      {tab === 'versions' && (
        <div className="space-y-3">
          {versions.length === 0 ? (
            <p className="text-gray-500 text-center py-10">No schema versions yet</p>
          ) : (
            versions.map((v) => (
              <div key={v.version_number} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-white">Version {v.version_number}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">{new Date(v.created_at).toLocaleString()}</span>
                    <button
                      onClick={() => setRollbackModal({ open: true, version: v.version_number })}
                      className="flex items-center gap-1 px-2 py-1 text-xs bg-amber-900/50 hover:bg-amber-800/50 text-amber-300 rounded transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" /> Rollback
                    </button>
                  </div>
                </div>
                <details className="text-sm">
                  <summary className="text-gray-400 cursor-pointer hover:text-gray-200">View schema</summary>
                  <pre className="mt-2 p-3 bg-gray-950 rounded-lg text-sm text-gray-300 font-mono overflow-x-auto max-h-[300px] overflow-y-auto">
                    {JSON.stringify(v.schema, null, 2)}
                  </pre>
                </details>
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={rollbackModal.open}
        title="Rollback Schema"
        message={`Are you sure you want to rollback to version ${rollbackModal.version}? The current schema will be saved as a new version.`}
        confirmLabel="Rollback"
        variant="warning"
        onConfirm={handleRollback}
        onCancel={() => setRollbackModal({ open: false, version: null })}
      />
    </div>
  );
}
