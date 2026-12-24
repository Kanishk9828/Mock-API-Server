import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';
import JsonEditor from '../components/JsonEditor';
import CopyButton from '../components/CopyButton';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import toast from 'react-hot-toast';
import { errorText, mockUrl } from '../lib/api';
import JsonStream from '../components/JsonStream';
import Route from '../components/Route';
import Wire from '../components/Wire';

const HISTORY_PER_PAGE = 10;
const STATUS = [[200, 'OK'], [400, 'Bad request'], [401, 'Unauthorized'], [403, 'Forbidden'], [404, 'Not found'], [409, 'Conflict'], [422, 'Unprocessable'], [500, 'Server error'], [502, 'Bad gateway'], [503, 'Unavailable']];

const safeParse = (text) => { try { return JSON.parse(text); } catch { return {}; } };

export default function ModuleDetail() {
  const { projectName, moduleName } = useParams();
  const [module, setModule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('mock');

  // Schema editors
  const [schemaText, setSchemaText] = useState('');
  const [errorSchemasText, setErrorSchemasText] = useState('{}');
  const [requestSchemaText, setRequestSchemaText] = useState('');
  const [saving, setSaving] = useState(false);

  // Mock tester
  const [mockInput, setMockInput] = useState('{}');
  const [mockStatusCode, setMockStatusCode] = useState(200);
  const [run, setRun] = useState(0); // counts answers, so each one animates in
  const [mockResult, setMockResult] = useState(null);
  const [mockError, setMockError] = useState(null);
  const [mocking, setMocking] = useState(false);

  // History & Versions
  const [history, setHistory] = useState([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [versions, setVersions] = useState([]);
  const [rollbackModal, setRollbackModal] = useState({ open: false, version: null });

  const url = mockUrl(projectName, moduleName);
  const curl = `curl -X POST '${url}' \\
  -H 'Authorization: Bearer ${localStorage.getItem('token')}' \\
  -H 'Content-Type: application/json' \\
  -d '${JSON.stringify({ status_code: mockStatusCode, input: safeParse(mockInput) }).replaceAll("'", "'\\''")}'`;

  const fetchModule = () => {
    api.get(`/project/${projectName}/module/${moduleName}`)
      .then((res) => {
        setModule(res.data);
        setSchemaText(JSON.stringify(res.data.response_schema, null, 2));
        setErrorSchemasText(JSON.stringify(res.data.error_schemas || {}, null, 2));
        setRequestSchemaText(JSON.stringify(res.data.request_schema || {}, null, 2));
      })
      .catch(() => toast.error('Could not load this endpoint'))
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
        toast.error(errorText(err, 'Update failed'));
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
      setMockResult({ data: res.data, status: mockStatusCode, source: res.headers['x-mock-source'] });
      setRun((n) => n + 1);
      window.dispatchEvent(new Event('ai-used'));
    } catch (err) {
      if (err instanceof SyntaxError) {
        toast.error('Invalid JSON input');
      } else if (err.response) {
        setRun((n) => n + 1);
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
      toast.error(errorText(err, 'Rollback failed'));
    } finally {
      setRollbackModal({ open: false, version: null });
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
  if (!module) return <div className="text-center py-20 text-gray-400">Endpoint not found</div>;

  const answer = mockResult || mockError;
  const hasRequestSchema = module.request_schema && Object.keys(module.request_schema).length > 0;

  const errorCount = Object.keys(module.error_schemas || {}).length;
  const tabs = [
    ['mock', 'Try it'],
    ['schema', 'Response'],
    ['request', hasRequestSchema ? 'Request rules (on)' : 'Request rules'],
    ['errors', errorCount ? `Errors (${errorCount})` : 'Errors'],
    ['history', 'History'],
    ['versions', 'Versions'],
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

      <h1 className="mb-2 text-[28px] leading-8 font-medium text-white">{moduleName}</h1>
      <div className="mb-8 flex items-center gap-3">
        <Route project={projectName} endpoint={moduleName} />
        <CopyButton text={url} label="Copy URL" />
      </div>

      <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto border-b border-gray-800">
        {tabs.map(([id, text]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`-mb-px h-11 whitespace-nowrap border-b-2 px-3 text-sm transition-colors ${tab === id ? 'border-accent text-white' : 'border-transparent text-gray-400 hover:text-gray-200'}`}
          >
            {text}
          </button>
        ))}
      </div>

      {/* Response Schema Tab */}
      {tab === 'schema' && (
        <div>
          <p className="text-sm text-gray-500 mb-3">What a successful response looks like. Every mock follows this shape.</p>
          <JsonEditor value={schemaText} onChange={setSchemaText} minHeight="400px" />
          <button
            onClick={handleSaveSchema}
            disabled={saving}
            className="mt-3 flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hi disabled:opacity-50 text-accent-ink text-sm rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving' : 'Save'}
          </button>
        </div>
      )}

      {/* Error Schemas Tab */}
      {tab === 'errors' && (
        <div>
          <p className="text-sm text-gray-500 mb-3">
            Give an error code its own shape. Codes without one answer with a standard message.
          </p>
          <p className="text-xs text-gray-600 mb-3 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
            Format: <code>{`{"400": {"error": {"type":"string"}, "message": {"type":"string"}}, "404": {...}}`}</code>
          </p>
          <JsonEditor value={errorSchemasText} onChange={setErrorSchemasText} minHeight="350px" />
          <button
            onClick={handleSaveSchema}
            disabled={saving}
            className="mt-3 flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hi disabled:opacity-50 text-accent-ink text-sm rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving' : 'Save'}
          </button>
        </div>
      )}

      {/* Request Schema Tab */}
      {tab === 'request' && (
        <div>
          <p className="text-sm text-gray-500 mb-3">
            Describe what a valid request contains. Requests that break these rules are rejected with a reason.
          </p>
          <p className="text-xs text-gray-600 mb-3 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
            Format: <code>{`{"required": ["userId"], "properties": {"userId": {"type": "string"}, "limit": {"type": "number"}}}`}</code>
            You can also use the same format as response schemas. Set to <code>{`{}`}</code> to accept anything.
          </p>
          <JsonEditor value={requestSchemaText} onChange={setRequestSchemaText} minHeight="300px" />
          <button
            onClick={handleSaveSchema}
            disabled={saving}
            className="mt-3 flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hi disabled:opacity-50 text-accent-ink text-sm rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving' : 'Save'}
          </button>
        </div>
      )}

      {/* Mock Tester Tab */}
      {tab === 'mock' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="lg:col-span-2"><Wire run={run} waiting={mocking} ok={!answer || answer.status < 400} /></div>
          <section className="min-w-0">
            <div className="mb-2 flex h-9 items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-gray-300">Request</h2>
              <CopyButton text={curl} label="Copy as cURL" title="Includes your login token, so do not share it" />
            </div>
            <JsonEditor value={mockInput} onChange={setMockInput} minHeight="240px" />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <select
                aria-label="Status code to return"
                value={mockStatusCode}
                onChange={(e) => setMockStatusCode(Number(e.target.value))}
                className="h-11 rounded-lg border border-gray-700 bg-gray-900 px-3 text-sm text-white lg:h-9"
              >
                {STATUS.map(([code, name]) => <option key={code} value={code}>{code} {name}</option>)}
              </select>
              <button onClick={handleMock} disabled={mocking} className="h-11 rounded-lg bg-accent px-5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hi disabled:opacity-60 lg:h-9">
                {mocking ? 'Sending' : 'Send request'}
              </button>
            </div>
            <p className="mt-3 text-[13px] leading-5 text-gray-500">
              {mockStatusCode === 200 ? 'Answers with data that fits your response schema.'
                : module.error_schemas?.[String(mockStatusCode)] ? 'Answers with data that fits your schema for this error.'
                : 'No schema for this error yet, so it answers with a standard message.'}
            </p>
          </section>

          <section aria-live="polite" className="min-w-0">
            <div className="mb-2 flex h-9 items-center justify-between gap-3">
              <h2 className="flex items-baseline gap-3 text-sm font-medium text-gray-300">
                Response
                {answer && <span className={`font-mono text-[13px] ${answer.status < 400 ? 'text-accent' : 'text-red-400'}`}>{answer.status}</span>}
                {answer?.source && <span className="text-[13px] font-normal text-gray-500">{answer.source === 'ai' ? 'written by AI' : 'generated from the schema'}</span>}
              </h2>
              {answer && <CopyButton text={JSON.stringify(answer.data, null, 2)} />}
            </div>
            <pre className="min-h-[240px] max-h-[560px] overflow-auto rounded-xl border border-gray-800 bg-[#0f0f10] p-4 font-mono text-[13px] leading-6 text-gray-200">
              {answer ? <JsonStream key={run} data={answer.data} delay={350} /> : <span className="whitespace-normal font-sans text-gray-500">{mocking ? 'Waiting for the response' : 'Send the request to see what your frontend would get'}</span>}
            </pre>
          </section>
        </div>
      )}

      {/* History Tab */}
      {tab === 'history' && (
        <div className="space-y-3">
          {history.length === 0 ? (
            <p className="text-gray-500 text-center py-10">No requests yet. Send one from Try it.</p>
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
                      className="flex items-center gap-1 px-2 py-1 text-xs rounded-lg border border-gray-700 text-gray-200 hover:bg-gray-800 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" /> Go back to this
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
        title="Go back to this version"
        message={`Go back to version ${rollbackModal.version}? The current schema will be saved as a new version.`}
        confirmLabel="Go back"
        variant="warning"
        onConfirm={handleRollback}
        onCancel={() => setRollbackModal({ open: false, version: null })}
      />
    </div>
  );
}
