import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { PlusCircle, Layers, Eye } from 'lucide-react';
import JsonEditor from '../components/JsonEditor';
import CopyButton from '../components/CopyButton';
import toast from 'react-hot-toast';
import { errorText, mockUrl } from '../lib/api';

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
      toast.success('The schema is valid');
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
      setRegistered({ projectName: projectName.trim(), moduleName: moduleName.trim(), url: mockUrl(projectName.trim(), moduleName.trim()) });
      toast.success('Endpoint registered');
    } catch (err) {
      if (err instanceof SyntaxError) {
        toast.error('Invalid JSON schema');
      } else {
        toast.error(errorText(err, 'Registration failed'));
      }
    } finally {
      setLoading(false);
    }
  };

  if (registered) {
    return (
      <div className="max-w-2xl mx-auto py-16">
        <h2 className="text-2xl font-medium text-white mb-2">Endpoint ready</h2>
        <p className="text-gray-400 mb-4">Send a POST request to this address:</p>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6 flex flex-wrap items-center gap-3">
          <code className="font-mono text-[13px] break-all text-gray-200">{registered.url}</code>
          <CopyButton text={registered.url} />
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate(`/project/${registered.projectName}/module/${registered.moduleName}`)}
            className="px-4 py-2 bg-accent hover:bg-accent-hi text-accent-ink text-sm rounded-lg transition-colors"
          >
            Open endpoint
          </button>
          <button
            onClick={() => { setRegistered(null); setProjectName(''); setModuleName(''); setSchemaText(SCHEMA_TEMPLATES['Custom']); setSelectedTemplate('Custom'); }}
            className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
          >
            Create another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
          <h1 className="text-2xl font-medium text-white">Create endpoint</h1>
          <p className="text-sm text-gray-400">Name it, describe the response, and it answers right away</p>
        </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Project name</label>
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
            <label className="block text-sm font-medium text-gray-300 mb-1">Endpoint name</label>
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

        {/* Start froms */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            <Layers className="w-4 h-4 inline mr-1" />
            Start from
          </label>
          <div className="flex flex-wrap gap-2 mb-3">
            {Object.keys(SCHEMA_TEMPLATES).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => handleTemplateChange(name)}
                className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
                  selectedTemplate === name
                    ? 'bg-accent text-accent-ink'
                    : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Response schema</label>
          <JsonEditor value={schemaText} onChange={setSchemaText} minHeight="300px" />
          {!isValidJson() && schemaText.length > 0 && (
            <p className="mt-1 text-xs text-red-400">This is not valid JSON. Fix errors before submitting</p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={loading || !isValidJson()}
            className="flex items-center gap-2 px-6 py-2.5 bg-accent hover:bg-accent-hi disabled:opacity-50 text-accent-ink font-medium rounded-lg transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            {loading ? 'Creating' : 'Create endpoint'}
          </button>
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewing || !isValidJson()}
            className="flex items-center gap-2 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
            Check schema
          </button>
        </div>
      </form>

      {previewResult && (
        <div className="mt-6">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-300">Schema</label>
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
