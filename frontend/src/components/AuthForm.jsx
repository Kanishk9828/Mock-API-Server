import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, Eye, EyeOff } from 'lucide-react';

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
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Zap className="w-8 h-8 text-violet-400" />
            <h1 className="text-3xl font-bold text-white">MockVerse</h1>
          </div>
          <p className="text-gray-400">
            {isSignup ? 'Create your account' : 'Sign in to your account'}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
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
              className={`w-full px-3 py-2 bg-gray-800 border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent ${errors.mail ? 'border-red-500' : 'border-gray-700'}`}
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
                className={`w-full px-3 py-2 pr-10 bg-gray-800 border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent ${errors.password ? 'border-red-500' : 'border-gray-700'}`}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password}</p>}
            {isSignup && !errors.password && password.length > 0 && (
              <div className="mt-2 flex gap-1">
                {[
                  password.length >= 8,
                  /[A-Z]/.test(password),
                  /\d/.test(password),
                ].map((ok, i) => (
                  <div key={i} className={`h-1 flex-1 rounded-full ${ok ? 'bg-green-500' : 'bg-gray-700'}`} />
                ))}
              </div>
            )}
          </div>
          {isSignup && (
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-300 mb-1">Confirm Password</label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setErrors(prev => ({ ...prev, confirmPassword: undefined })); }}
                required
                autoComplete="new-password"
                className={`w-full px-3 py-2 bg-gray-800 border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent ${errors.confirmPassword ? 'border-red-500' : 'border-gray-700'}`}
                placeholder="••••••••"
              />
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-400">{errors.confirmPassword}</p>}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
          >
            {loading
              ? (isSignup ? 'Creating account...' : 'Signing in...')
              : (isSignup ? 'Sign Up' : 'Sign In')
            }
          </button>
          <p className="text-center text-sm text-gray-400">
            {isSignup ? (
              <>Already have an account?{' '}<Link to="/login" className="text-violet-400 hover:text-violet-300">Sign in</Link></>
            ) : (
              <>Don't have an account?{' '}<Link to="/signup" className="text-violet-400 hover:text-violet-300">Sign up</Link></>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
