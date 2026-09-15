import { useState } from 'react';
import api from '../lib/api';
import { FileJson, ArrowRight, RotateCcw } from 'lucide-react';
import JsonEditor from '../components/JsonEditor';
import CopyButton from '../components/CopyButton';
import toast from 'react-hot-toast';

const SAMPLE_JSON = `{
  "orderId": "ORD-12345",
  "customer": {
    "name": "Jane Doe",
    "email": "jane@example.com"
  },
  "items": [
    { "product": "Laptop", "quantity": 1, "price": 999.99 },
    { "product": "Mouse", "quantity": 2, "price": 29.99 }
  ],
  "total": 1059.97,
  "paid": true,
  "createdAt": "2026-04-07T10:30:00Z"
}`;

export default function SchemaGenerator() {
  const [inputJson, setInputJson] = useState(SAMPLE_JSON);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const isValidJson = () => {
    try { JSON.parse(inputJson); return true; } catch { return false; }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!isValidJson()) { toast.error('Fix JSON errors first'); return; }
    setLoading(true);
    setResult(null);
    try {
      const parsed = JSON.parse(inputJson);
      const res = await api.post('/generate-schema', { response: parsed });
      setResult(res.data);
      toast.success('Schema inferred successfully!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Schema inference failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setInputJson(SAMPLE_JSON);
    setResult(null);
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
          <FileJson className="w-5 h-5 text-violet-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Schema Generator</h1>
          <p className="text-sm text-gray-400">Paste a sample JSON response and AI will infer the schema</p>
        </div>
      </div>

      <form onSubmit={handleGenerate}>
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Input */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-300">Sample JSON Response</label>
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 transition-colors"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
            <JsonEditor value={inputJson} onChange={setInputJson} minHeight="400px" />
            {!isValidJson() && inputJson.length > 0 && (
              <p className="mt-1 text-xs text-red-400">Invalid JSON — fix errors before generating</p>
            )}
          </div>

          {/* Output */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-300">Inferred Schema</label>
              {result && <CopyButton text={JSON.stringify(result, null, 2)} />}
            </div>
            {result ? (
              <JsonEditor value={JSON.stringify(result, null, 2)} readOnly minHeight="400px" />
            ) : (
              <div className="flex items-center justify-center border border-dashed border-gray-800 rounded-xl bg-gray-900/50" style={{ minHeight: '400px' }}>
                <p className="text-sm text-gray-600">
                  {loading ? 'Inferring schema...' : 'Schema will appear here'}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 mt-4">
          <button
            type="submit"
            disabled={loading || !isValidJson()}
            className="flex items-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-medium rounded-lg transition-colors"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Inferring Schema...
              </>
            ) : (
              <>
                <ArrowRight className="w-4 h-4" />
                Generate Schema
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
