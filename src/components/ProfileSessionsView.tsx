import { FormEvent, useEffect, useState } from 'react';
import { Check, LogOut, MonitorSmartphone, Shield, Trash2 } from 'lucide-react';
import { SessionInfo, UserProfile } from '../shared/types.ts';

interface ProfileSessionsViewProps {
  isAuthenticated: boolean;
  user: UserProfile | null;
  sessions: SessionInfo[];
  onRequireAuth: () => void;
  onUpdateProfile: (payload: {
    displayName: string;
    avatarColor: string;
  }) => Promise<void>;
  onRevokeSession: (sessionId: string) => Promise<void>;
  onRevokeOthers: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const ACCENT_COLORS = ['#E11D48', '#2563EB', '#D97706', '#059669', '#7C3AED'];

export function ProfileSessionsView({
  isAuthenticated,
  user,
  sessions,
  onRequireAuth,
  onUpdateProfile,
  onRevokeSession,
  onRevokeOthers,
  onSignOut,
}: ProfileSessionsViewProps) {
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [avatarColor, setAvatarColor] = useState(
    user?.avatarColor || '#E11D48'
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setAvatarColor(user.avatarColor);
    }
  }, [user]);

  if (!isAuthenticated || !user) {
    return (
      <section className="max-w-3xl mx-auto py-16 px-4 text-center">
        <div className="bg-[#131418] border border-white/10 rounded-xl p-8 space-y-4">
          <Shield className="w-10 h-10 text-[#E11D48] mx-auto" />
          <h2 className="font-display text-2xl font-semibold text-white">
            Sign in to view your account &amp; sessions
          </h2>
          <p className="text-sm text-[#9CA3AF] max-w-md mx-auto leading-relaxed">
            Inspect active browser sessions, update your profile details, and manage device sign-outs.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-sm font-semibold text-white transition-colors"
          >
            Sign In or Create Account
          </button>
        </div>
      </section>
    );
  }

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onUpdateProfile({ displayName, avatarColor });
      setSavedMsg('Profile saved.');
      setTimeout(() => setSavedMsg(null), 2600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
            Account Profile &amp; Active Sessions
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Manage your household profile and revoke active session tokens at any time.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E5E7EB] transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-[#E11D48]/10 border border-[#E11D48]/30 text-sm text-[#FDA4AF]"
        >
          {error}
        </div>
      )}

      {savedMsg && (
        <div className="px-4 py-3 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-sm text-[#6EE7B7] flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleProfileSave}
          className="lg:col-span-5 bg-[#131418] border border-white/10 rounded-xl p-5 space-y-5 h-fit"
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center font-display text-lg font-bold text-white shrink-0"
              style={{ backgroundColor: avatarColor }}
            >
              {(displayName || user.displayName).charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-medium text-white truncate">{user.displayName}</p>
              <p className="text-xs text-[#9CA3AF] truncate">{user.email}</p>
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              Display Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#E11D48]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#D1D5DB] mb-2">
              Profile Accent Color
            </span>
            <div className="flex items-center gap-2.5">
              {ACCENT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select color ${hex}`}
                  onClick={() => setAvatarColor(hex)}
                  className={`w-8 h-8 rounded-full transition-transform ${
                    avatarColor === hex
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-[#131418] scale-110'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-sm font-semibold text-white transition-colors"
          >
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-[#131418] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <MonitorSmartphone className="w-5 h-5 text-[#E11D48]" />
              <h3 className="font-display text-lg font-medium text-white">
                Active Authenticated Sessions
              </h3>
            </div>
            {sessions.length > 1 && (
              <button
                type="button"
                onClick={onRevokeOthers}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E5E7EB] transition-colors whitespace-nowrap"
              >
                Sign Out Other Sessions
              </button>
            )}
          </div>

          <div className="space-y-3">
            {sessions.map((sess) => (
              <div
                key={sess.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-[#0A0A0C] border border-white/10"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-white">
                    <span>{sess.label}</span>
                    {sess.current && (
                      <span className="text-xs font-normal text-[#6EE7B7]">
                        · Current Session
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#9CA3AF] font-mono tabular-nums">
                    Started {new Date(sess.createdAt).toLocaleDateString()} · Last
                    active {new Date(sess.lastActiveAt).toLocaleTimeString()}
                  </p>
                </div>

                {!sess.current && (
                  <button
                    type="button"
                    onClick={() => onRevokeSession(sess.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-[#E11D48]/20 text-xs font-medium text-[#D1D5DB] hover:text-[#FDA4AF] transition-colors self-start sm:self-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Revoke</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
