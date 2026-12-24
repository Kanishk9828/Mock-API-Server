import { useState } from 'react';
import { Link } from 'react-router-dom';
import Route from './Route';
import { Eye, EyeOff } from 'lucide-react';

const REQUEST = `{
  "orderId": "ORD-2041"
}`;
const RESPONSE = `{
  "orderId": "ORD-2041",
  "customer": "Asha Verma",
  "items": [
    { "product": "Desk lamp", "quantity": 2, "price": 1249 },
    { "product": "Notebook", "quantity": 3, "price": 180 }
  ],
  "totalAmount": 3038,
  "status": "shipped"
}`;

// What the product does, in one picture: a request goes in, a believable response comes out
function Preview() {
  return (
    <div className="hidden items-center border-l border-gray-800 bg-[#0f0f10] px-12 lg:flex xl:px-20" aria-hidden="true">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-gray-800 bg-gray-900">
        <div className="flex items-center justify-between border-b border-gray-800 px-5 py-3"><Route project="shop" endpoint="order" /></div>
        <pre className="border-b border-gray-800 px-5 py-4 font-mono text-[13px] leading-6 text-gray-400">{REQUEST}</pre>
        <div className="flex items-center gap-2 px-5 pt-4 font-mono text-[13px]"><span className="text-accent">200 OK</span></div>
        <pre className="px-5 pt-2 pb-5 font-mono text-[13px] leading-6 text-gray-200">{RESPONSE}</pre>
      </div>
    </div>
  );
}

export default function AuthForm({ mode, onSubmit, loading }) {
  const [mail, setMail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});

  const isSignup = mode === 'signup';

  const validate = () => {
    const errs = {};
    if (!mail.trim()) errs.mail = 'Email is required';
    if (!password) {
      errs.password = 'Password is required';
    } else if (isSignup) {
      if (password.length < 8) errs.password = 'Password must be at least 8 characters';
      else if (!/[A-Z]/.test(password)) errs.password = 'Must contain an uppercase letter';
      else if (!/\d/.test(password)) errs.password = 'Must contain a digit';
    }
    if (isSignup && password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onSubmit(mail, password);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-4 py-12 sm:px-12 lg:px-20">
        <div className="w-full max-w-sm">
          <p className="mb-12 text-[17px] font-medium text-white">MockVerse</p>
          <h1 className="mb-2 text-[32px] leading-9 font-medium text-white">
            {isSignup ? 'Build the frontend before the backend exists' : 'Log in to your mocks'}
          </h1>
          <p className="mb-8 text-sm leading-6 text-gray-400">
            {isSignup ? 'Describe a response once and call it like a real API' : 'Your projects and endpoints are where you left them'}
          </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1">Email</label>
            <input
              id="email"
              type="email"
              value={mail}
              onChange={(e) => { setMail(e.target.value); setErrors(prev => ({ ...prev, mail: undefined })); }}
              required
              autoFocus
              autoComplete="email"
              className={`w-full px-3 py-2 h-11 bg-gray-900 border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent ${errors.mail ? 'border-red-500' : 'border-gray-700'}`}
              placeholder="you@example.com"
            />
            {errors.mail && <p className="mt-1 text-xs text-red-400">{errors.mail}</p>}
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-1">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setErrors(prev => ({ ...prev, password: undefined })); }}
                required
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                className={`w-full px-3 py-2 pr-10 h-11 bg-gray-900 border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent ${errors.password ? 'border-red-500' : 'border-gray-700'}`}

              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password}</p>}
            {isSignup && !errors.password && (
              <p className="mt-2 text-[13px] leading-5 text-gray-500">8 characters, with a capital letter and a number</p>
            )}
          </div>
          {isSignup && (
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-300 mb-1">Repeat password</label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setErrors(prev => ({ ...prev, confirmPassword: undefined })); }}
                required
                autoComplete="new-password"
                className={`w-full px-3 py-2 h-11 bg-gray-900 border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent ${errors.confirmPassword ? 'border-red-500' : 'border-gray-700'}`}

              />
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-400">{errors.confirmPassword}</p>}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-accent hover:bg-accent-hi disabled:opacity-50 disabled:cursor-not-allowed text-accent-ink font-medium rounded-lg transition-colors"
          >
            {loading
              ? (isSignup ? 'Creating account' : 'Logging in')
              : (isSignup ? 'Create account' : 'Log in')
            }
          </button>
          <p className="text-center text-sm text-gray-400">
            {isSignup ? (
              <>Already have one?{' '}<Link to="/login" className="text-violet-400 hover:text-violet-300">Log in</Link></>
            ) : (
              <>New here?{' '}<Link to="/signup" className="text-violet-400 hover:text-violet-300">Create an account</Link></>
            )}
          </p>
        </form>
        </div>
      </div>
      <Preview />
    </div>
  );
}
