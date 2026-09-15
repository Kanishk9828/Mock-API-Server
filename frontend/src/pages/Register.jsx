import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { PlusCircle, Layers, Eye } from 'lucide-react';
import JsonEditor from '../components/JsonEditor';
import CopyButton from '../components/CopyButton';
import toast from 'react-hot-toast';

const SCHEMA_TEMPLATES = {
  'Custom': '{\n  "field_name": { "type": "string" },\n  "amount": { "type": "number" },\n  "status": { "type": "string", "enum": ["SUCCESS", "FAILED"] }\n}',
  'User Profile': '{\n  "userId": { "type": "string" },\n  "firstName": { "type": "string" },\n  "lastName": { "type": "string" },\n  "email": { "type": "string" },\n  "phone": { "type": "string" },\n  "avatar": { "type": "string" },\n  "role": { "type": "string", "enum": ["user", "admin", "moderator"] },\n  "isActive": { "type": "boolean" },\n  "createdAt": { "type": "string" }\n}',
  'Product': '{\n  "productId": { "type": "string" },\n  "name": { "type": "string" },\n  "description": { "type": "string" },\n  "price": { "type": "number" },\n  "currency": { "type": "string", "enum": ["USD", "EUR", "GBP", "INR"] },\n  "category": { "type": "string" },\n  "inStock": { "type": "boolean" },\n  "rating": { "type": "number" },\n  "imageUrl": { "type": "string" }\n}',
  'Order': '{\n  "orderId": { "type": "string" },\n  "customerId": { "type": "string" },\n  "items": {\n    "type": "array",\n    "items": {\n      "productId": { "type": "string" },\n      "quantity": { "type": "number" },\n      "price": { "type": "number" }\n    }\n  },\n  "totalAmount": { "type": "number" },\n  "status": { "type": "string", "enum": ["pending", "confirmed", "shipped", "delivered", "cancelled"] },\n  "shippingAddress": { "type": "string" },\n  "createdAt": { "type": "string" }\n}',
  'Payment': '{\n  "paymentId": { "type": "string" },\n  "orderId": { "type": "string" },\n  "amount": { "type": "number" },\n  "currency": { "type": "string", "enum": ["USD", "EUR", "GBP", "INR"] },\n  "method": { "type": "string", "enum": ["card", "upi", "netbanking", "wallet"] },\n  "status": { "type": "string", "enum": ["SUCCESS", "FAILED", "PENDING", "REFUNDED"] },\n  "transactionId": { "type": "string" },\n  "timestamp": { "type": "string" }\n}',
  'API Response': '{\n  "success": { "type": "boolean" },\n  "message": { "type": "string" },\n  "data": {\n    "type": "object",\n    "properties": {\n      "id": { "type": "string" },\n      "name": { "type": "string" }\n    }\n  },\n  "metadata": {\n    "type": "object",\n    "properties": {\n      "page": { "type": "number" },\n      "totalPages": { "type": "number" },\n      "totalItems": { "type": "number" }\n    }\n  }\n}',
};

export default function Register() {
  const [projectName, setProjectName] = useState('');
  const [moduleName, setModuleName] = useState('');
  const [schemaText, setSchemaText] = useState(SCHEMA_TEMPLATES['Custom']);
  const [selectedTemplate, setSelectedTemplate] = useState('Custom');
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState(null);
  const [registered, setRegistered] = useState(null);
  const navigate = useNavigate();

  const handleTemplateChange = (name) => {
    setSelectedTemplate(name);
    setSchemaText(SCHEMA_TEMPLATES[name]);
  };

  const isValidJson = () => {
    try { JSON.parse(schemaText); return true; } catch { return false; }
  };

  const handlePreview = async () => {
    if (!isValidJson()) { toast.error('Fix JSON errors first'); return; }
    if (!projectName.trim() || !moduleName.trim()) { toast.error('Enter project and module names'); return; }
    setPreviewing(true);
    setPreviewResult(null);
    try {
      // Register, then immediately generate a mock, then show it
      // But user might not want to register yet, so we'll just show a preview
      // by sending the schema to a temporary mock call if the endpoint exists
      // For simplicity, show the parsed schema as a preview
      const parsed = JSON.parse(schemaText);
      setPreviewResult(parsed);
      toast.success('Schema is valid! Preview shown below.');
    } catch {
      toast.error('Invalid JSON schema');
    } finally {
      setPreviewing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidJson()) { toast.error('Invalid JSON schema'); return; }
    setLoading(true);
    try {
      const schema = JSON.parse(schemaText);
      await api.post('/register', {
        project_name: projectName.trim(),
        module_name: moduleName.trim(),
        response_schema: schema,
      });
      const mockUrl = `/mockserver/mock/${projectName.trim()}/${moduleName.trim()}`;
      setRegistered({ projectName: projectName.trim(), moduleName: moduleName.trim(), mockUrl });
      toast.success('Endpoint registered!');
    } catch (err) {
      if (err instanceof SyntaxError) {
        toast.error('Invalid JSON schema');
      } else {
        toast.error(err.response?.data?.detail || 'Registration failed');
      }
    } finally {
      setLoading(false);
    }
  };

  if (registered) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16">
        <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4">
          <PlusCircle className="w-8 h-8 text-green-400" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Endpoint Registered!</h2>
        <p className="text-gray-400 mb-4">Your mock endpoint is ready to use:</p>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6 inline-block">
          <code className="text-violet-400 text-sm">{registered.mockUrl}</code>
          <CopyButton text={registered.mockUrl} className="ml-3" />
        </div>
        <div className="flex gap-3 justify-center">
          <button
            onClick={() => navigate(`/project/${registered.projectName}/module/${registered.moduleName}`)}
            className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors"
          >
            View Module
          </button>
          <button
            onClick={() => { setRegistered(null); setProjectName(''); setModuleName(''); setSchemaText(SCHEMA_TEMPLATES['Custom']); setSelectedTemplate('Custom'); }}
            className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
          >
            Register Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
          <PlusCircle className="w-5 h-5 text-violet-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Register Endpoint</h1>
          <p className="text-sm text-gray-400">Create a new mock endpoint with a response schema</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Project Name</label>
            <input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              required
              maxLength={100}
              placeholder="MyProject"
              className="w-full px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Module Name</label>
            <input
              value={moduleName}
              onChange={(e) => setModuleName(e.target.value)}
              required
              maxLength={100}
              placeholder="get_users"
              className="w-full px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
        </div>

        {/* Schema Templates */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            <Layers className="w-4 h-4 inline mr-1" />
            Schema Template
          </label>
          <div className="flex flex-wrap gap-2 mb-3">
            {Object.keys(SCHEMA_TEMPLATES).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => handleTemplateChange(name)}
                className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
                  selectedTemplate === name
                    ? 'bg-violet-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Response Schema (JSON)</label>
          <JsonEditor value={schemaText} onChange={setSchemaText} minHeight="300px" />
          {!isValidJson() && schemaText.length > 0 && (
            <p className="mt-1 text-xs text-red-400">Invalid JSON - fix errors before submitting</p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={loading || !isValidJson()}
            className="flex items-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-medium rounded-lg transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            {loading ? 'Registering...' : 'Register Endpoint'}
          </button>
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewing || !isValidJson()}
            className="flex items-center gap-2 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
            Preview Schema
          </button>
        </div>
      </form>

      {previewResult && (
        <div className="mt-6">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-300">Schema Preview</label>
            <CopyButton text={JSON.stringify(previewResult, null, 2)} />
          </div>
          <pre className="p-4 bg-gray-900 border border-gray-800 rounded-xl text-sm text-green-300 font-mono overflow-x-auto max-h-[400px] overflow-y-auto">
            {JSON.stringify(previewResult, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
