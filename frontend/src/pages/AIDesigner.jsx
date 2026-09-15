import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { Sparkles, CheckCircle, AlertCircle } from 'lucide-react';
import CopyButton from '../components/CopyButton';
import toast from 'react-hot-toast';

export default function AIDesigner() {
  const [description, setDescription] = useState('');
  const [projectName, setProjectName] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const navigate = useNavigate();

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (description.trim().length < 10) {
      toast.error('Please provide a more detailed description (at least 10 characters)');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const body = { description };
      if (projectName.trim()) body.project_name = projectName.trim();
      const res = await api.post('/generate-api', body);
      setResult(res.data);
      toast.success(`${res.data.endpoints?.length || 0} endpoints generated!`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Generation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-violet-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">AI API Designer</h1>
          <p className="text-sm text-gray-400">Describe your API in plain English and let AI design it</p>
        </div>
      </div>

      <form onSubmit={handleGenerate} className="space-y-4 mb-8">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">API Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            required
            maxLength={2000}
            placeholder="e.g. A food delivery API with endpoints for restaurants, menu items, orders, delivery tracking, and user reviews..."
            className="w-full p-4 bg-gray-900 border border-gray-800 rounded-xl text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-y"
          />
          <p className="mt-1 text-xs text-gray-600">{description.length}/2000</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Project Name (optional)</label>
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            maxLength={100}
            placeholder="Leave blank for AI-generated name"
            className="w-full px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !description.trim()}
          className="flex items-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-medium rounded-lg transition-colors"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Designing API...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate API
            </>
          )}
        </button>
      </form>

      {result && (
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h2 className="text-lg font-semibold text-white mb-1">{result.project_name}</h2>
            <p className="text-sm text-gray-400 mb-3">{result.description}</p>
            <p className="text-sm text-green-400">{result.message}</p>
          </div>

          {result.endpoints?.map((ep, i) => (
            <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-4 h-4 text-green-400" />
                <span className="font-medium text-white">{ep.module_name}</span>
                <span className="text-xs bg-violet-900/50 text-violet-300 px-2 py-0.5 rounded">{ep.method}</span>
              </div>
              <p className="text-sm text-gray-400 mb-2">{ep.description}</p>
              <div className="flex items-center gap-2 mb-2">
                <p className="text-xs text-gray-500">
                  Mock URL: <code className="text-violet-400">{ep.mock_url}</code>
                </p>
                <CopyButton text={ep.mock_url} />
              </div>
              <details className="text-sm">
                <summary className="text-gray-400 cursor-pointer hover:text-gray-200">View schema & sample input</summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs text-gray-500">Response Schema</p>
                      <CopyButton text={JSON.stringify(ep.response_schema, null, 2)} />
                    </div>
                    <pre className="p-3 bg-gray-950 rounded-lg text-sm text-gray-300 font-mono overflow-x-auto max-h-[300px] overflow-y-auto">
                      {JSON.stringify(ep.response_schema, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs text-gray-500">Sample Input</p>
                      <CopyButton text={JSON.stringify(ep.sample_input, null, 2)} />
                    </div>
                    <pre className="p-3 bg-gray-950 rounded-lg text-sm text-gray-300 font-mono overflow-x-auto max-h-[300px] overflow-y-auto">
                      {JSON.stringify(ep.sample_input, null, 2)}
                    </pre>
                  </div>
                </div>
              </details>
            </div>
          ))}

          {result.skipped?.length > 0 && (
            <div className="bg-amber-900/20 border border-amber-800/50 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-medium text-amber-300">Skipped ({result.skipped.length})</span>
              </div>
              {result.skipped.map((s, i) => (
                <p key={i} className="text-sm text-amber-200/70">{s.module_name}: {s.reason}</p>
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
