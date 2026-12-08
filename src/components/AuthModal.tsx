import { FormEvent, useState } from 'react';
import { Lock, ShieldCheck, UserCheck, X } from 'lucide-react';
import {
  AuthResponse,
  loginAccount,
  loginDemoFamily,
  registerAccount,
} from '../lib/api.ts';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (data: AuthResponse) => void;
}

export function AuthModal({
  isOpen,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [profileMode, setProfileMode] = useState<'standard' | 'kids'>(
    'standard'
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response =
        mode === 'login'
          ? await loginAccount({ email, password })
          : await registerAccount({
              email,
              password,
              displayName,
              profileMode,
            });
      onAuthenticated(response);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setLoading(true);
    try {
      const response = await loginDemoFamily();
      onAuthenticated(response);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-[#131418] border border-white/10 rounded-xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-2xl font-semibold text-white tracking-tight"
            >
              {mode === 'login' ? 'Sign in to KinoVault' : 'Create your account'}
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              {mode === 'login'
                ? 'Access your personal playlists, watch history, and parental controls.'
                : 'Save playlists and customize maturity filters across devices.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 text-[#9CA3AF] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#0A0A0C] border border-white/10 rounded-lg mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'bg-[#1D1F26] text-white'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'register'
                ? 'bg-[#1D1F26] text-white'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#E11D48]/10 border border-[#E11D48]/30 text-sm text-[#FDA4AF]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
              >
                Display Name
              </label>
              <input
                id="auth-display-name"
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Jordan Rivera"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E11D48]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E11D48]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E11D48]"
            />
          </div>

          {mode === 'register' && (
            <div>
              <span className="block text-sm font-medium text-[#E5E7EB] mb-1.5">
                Initial Profile Mode
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setProfileMode('standard')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors ${
                    profileMode === 'standard'
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-[#0A0A0C] border-white/10 text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Standard</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfileMode('kids')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors ${
                    profileMode === 'kids'
                      ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7]'
                      : 'bg-[#0A0A0C] border-white/10 text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Kids Safe</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {loading
              ? 'Authenticating...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-white/10 space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleDemoLogin}
            className="w-full py-2.5 px-4 rounded-lg bg-[#1D1F26] hover:bg-[#272A34] border border-white/10 text-sm font-medium text-white transition-colors whitespace-nowrap"
          >
            Continue as Demo Family Account
          </button>
          <div className="flex items-center justify-center gap-2 text-xs text-[#9CA3AF]">
            <Lock className="w-3.5 h-3.5 text-[#9CA3AF]" />
            <span>Salted scrypt credentials · Memory-scoped session tokens</span>
          </div>
        </div>
      </div>
    </div>
  );
}
