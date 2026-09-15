import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { Upload, CheckCircle, AlertCircle } from 'lucide-react';
import JsonEditor from '../components/JsonEditor';
import CopyButton from '../components/CopyButton';
import toast from 'react-hot-toast';

const SAMPLE_SPEC = `{
  "openapi": "3.0.3",
  "info": { "title": "Pet Store", "version": "1.0.0" },
  "paths": {
    "/pets": {
      "get": {
        "operationId": "list_pets",
        "summary": "List all pets",
        "responses": {
          "200": {
            "description": "A list of pets",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "pets": { "type": "array", "items": { "type": "object", "properties": { "id": { "type": "string" }, "name": { "type": "string" }, "species": { "type": "string" } } } },
                    "total": { "type": "integer" }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}`;

export default function OpenAPIImport() {
  const [specText, setSpecText] = useState(SAMPLE_SPEC);
  const [projectName, setProjectName] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [fileMode, setFileMode] = useState(false);
  const navigate = useNavigate();

  const isValidJson = () => {
    try { JSON.parse(specText); return true; } catch { return false; }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        setSpecText(JSON.stringify(parsed, null, 2));
        toast.success(`Loaded ${file.name}`);
      } catch {
        toast.error('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  const handleImport = async (e) => {
    e.preventDefault();
    if (!isValidJson()) { toast.error('Fix JSON errors first'); return; }
    setLoading(true);
    setResult(null);
    try {
      const spec = JSON.parse(specText);
      const body = { spec };
      if (projectName.trim()) body.project_name = projectName.trim();
      const res = await api.post('/import/openapi', body);
      setResult(res.data);
      toast.success(`${res.data.registered?.length || 0} endpoints imported!`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
          <Upload className="w-5 h-5 text-violet-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Import OpenAPI Spec</h1>
          <p className="text-sm text-gray-400">Upload an OpenAPI/Swagger spec to auto-register all endpoints</p>
        </div>
      </div>

      <form onSubmit={handleImport} className="space-y-4 mb-8">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-300">OpenAPI Specification</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFileMode(!fileMode)}
                className="text-xs text-violet-400 hover:text-violet-300"
              >
                {fileMode ? 'Paste JSON instead' : 'Upload file instead'}
              </button>
            </div>
          </div>
          {fileMode ? (
            <div className="border-2 border-dashed border-gray-800 rounded-xl p-8 text-center">
              <Upload className="w-8 h-8 text-gray-600 mx-auto mb-3" />
              <p className="text-sm text-gray-400 mb-3">Drop a .json file or click to browse</p>
              <input
                type="file"
                accept=".json,.yaml,.yml"
                onChange={handleFileUpload}
                className="block mx-auto text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:bg-violet-600 file:text-white hover:file:bg-violet-500"
              />
            </div>
          ) : (
            <JsonEditor value={specText} onChange={setSpecText} minHeight="350px" />
          )}
          {!fileMode && !isValidJson() && specText.length > 0 && (
            <p className="mt-1 text-xs text-red-400">Invalid JSON</p>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Project Name (optional)</label>
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            maxLength={100}
            placeholder="Leave blank to use spec title"
            className="w-full px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !isValidJson()}
          className="flex items-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-medium rounded-lg transition-colors"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Importing...
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              Import Spec
            </>
          )}
        </button>
      </form>

      {result && (
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h2 className="text-lg font-semibold text-white mb-1">{result.project_name}</h2>
            <p className="text-sm text-green-400">{result.message}</p>
          </div>

          {result.registered?.map((ep, i) => (
            <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle className="w-4 h-4 text-green-400" />
                <span className="font-medium text-white">{ep.module_name}</span>
                <span className="text-xs bg-violet-900/50 text-violet-300 px-2 py-0.5 rounded">{ep.method}</span>
              </div>
              <div className="flex items-center gap-2">
                <p className="text-xs text-gray-500">Mock URL: <code className="text-violet-400">{ep.mock_url}</code></p>
                <CopyButton text={ep.mock_url} />
              </div>
            </div>
          ))}

          {result.skipped?.length > 0 && (
            <div className="bg-amber-900/20 border border-amber-800/50 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-medium text-amber-300">Skipped ({result.skipped.length})</span>
              </div>
              {result.skipped.map((s, i) => (
                <p key={i} className="text-sm text-amber-200/70">{s.module_name || s.path}: {s.reason}</p>
              ))}
            </div>
          )}

          <button
            onClick={() => navigate(`/project/${result.project_name}`)}
            className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
          >
            View Project
          </button>
        </div>
      )}
    </div>
  );
}
