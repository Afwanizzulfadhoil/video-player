import { FormEvent, useState } from 'react';
import {
  Check,
  KeyRound,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  MaturityRating,
  ParentalSettings,
  UserProfile,
  VideoCategory,
} from '../shared/types.ts';

interface ParentalControlsViewProps {
  isAuthenticated: boolean;
  user: UserProfile | null;
  parental: ParentalSettings | null;
  filteredAdultCount: number;
  onRequireAuth: () => void;
  onUpdateParental: (payload: {
    safeModeEnabled?: boolean;
    maxRating?: MaturityRating;
    blockedCategories?: Exclude<VideoCategory, 'All'>[];
    blockedKeywords?: string[];
    currentPin?: string;
    newPin?: string | null;
  }) => Promise<void>;
  onSwitchProfileMode: (
    mode: 'standard' | 'kids',
    pin?: string
  ) => Promise<void>;
}

const RATINGS: { value: MaturityRating; label: string; summary: string }[] = [
  { value: 'G', label: 'G', summary: 'All ages only' },
  { value: 'PG', label: 'PG', summary: 'Parental guidance' },
  { value: 'PG-13', label: 'PG-13', summary: 'Teen & family' },
  { value: '18+', label: '18+', summary: 'Adult & unrestricted' },
];

const CATEGORIES: Exclude<VideoCategory, 'All'>[] = [
  'Animation',
  'Nature',
  'Sci-Fi',
  'Architecture',
  'Mature',
];

export function ParentalControlsView({
  isAuthenticated,
  user,
  parental,
  filteredAdultCount,
  onRequireAuth,
  onUpdateParental,
  onSwitchProfileMode,
}: ParentalControlsViewProps) {
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmCurrentPin, setConfirmCurrentPin] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [pendingAction, setPendingAction] = useState<(() => Promise<void>) | null>(
    null
  );
  const [pendingDescription, setPendingDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isAuthenticated || !user || !parental) {
    return (
      <section className="max-w-3xl mx-auto py-16 px-4 text-center">
        <div className="bg-[#131418] border border-white/10 rounded-xl p-8 space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#10B981] mx-auto" />
          <h2 className="font-display text-2xl font-semibold text-white">
            Sign in to customize Parental Controls
          </h2>
          <p className="text-sm text-[#9CA3AF] max-w-md mx-auto leading-relaxed">
            Safe Mode is automatically active for guest visitors, hiding all 18+ adult videos. Sign in to set a 4-digit Parental PIN, switch to Kids Profile, or customize rating limits.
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

  function flashSuccess(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  }

  async function runProtected(
    requiresPin: boolean,
    description: string,
    action: (pin?: string) => Promise<void>
  ) {
    setError(null);
    if (parental?.hasPin && requiresPin) {
      setPendingDescription(description);
      setPendingAction(() => async () => {
        await action(pinInput);
      });
      return;
    }
    setBusy(true);
    try {
      await action();
      flashSuccess('Parental control settings updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePinChallengeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pendingAction) return;
    setError(null);
    setBusy(true);
    try {
      await pendingAction();
      setPendingAction(null);
      setPinInput('');
      flashSuccess('PIN verified and settings updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect Parental PIN.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{4}$/.test(newPin)) {
      setError('Parental PIN must be exactly 4 digits.');
      return;
    }
    setBusy(true);
    try {
      await onUpdateParental({
        newPin,
        currentPin: parental?.hasPin ? confirmCurrentPin : undefined,
      });
      setNewPin('');
      setConfirmCurrentPin('');
      flashSuccess('4-digit Parental PIN saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update PIN.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemovePin() {
    await runProtected(true, 'remove your 4-digit Parental PIN', async (pin) => {
      await onUpdateParental({ newPin: null, currentPin: pin });
    });
  }

  async function handleToggleCategory(cat: Exclude<VideoCategory, 'All'>) {
    if (!parental) return;
    const isBlocked = parental.blockedCategories.includes(cat);
    const next = isBlocked
      ? parental.blockedCategories.filter((c) => c !== cat)
      : [...parental.blockedCategories, cat];
    await runProtected(
      isBlocked,
      `unblock the "${cat}" category`,
      async (pin) => {
        await onUpdateParental({
          blockedCategories: next,
          currentPin: pin,
        });
      }
    );
  }

  async function handleAddKeyword(e: FormEvent) {
    e.preventDefault();
    if (!parental) return;
    const cleaned = keywordInput.trim().toLowerCase();
    if (cleaned.length < 2) return;
    if (parental.blockedKeywords.includes(cleaned)) {
      setKeywordInput('');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onUpdateParental({
        blockedKeywords: [...parental.blockedKeywords, cleaned],
      });
      setKeywordInput('');
      flashSuccess(`Keyword "${cleaned}" added to blocklist.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add keyword.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveKeyword(kw: string) {
    if (!parental) return;
    await runProtected(true, `remove blocked keyword "${kw}"`, async (pin) => {
      await onUpdateParental({
        blockedKeywords: parental.blockedKeywords.filter((k) => k !== kw),
        currentPin: pin,
      });
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
            Adult Content Filter &amp; Parental Controls
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Enforced at the server catalog &amp; playlist boundary to protect younger viewers.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium">
          {parental.safeModeEnabled ? (
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 text-[#6EE7B7]">
              <ShieldCheck className="w-4 h-4" />
              <span>
                Safe Mode Active · {filteredAdultCount} mature{' '}
                {filteredAdultCount === 1 ? 'title' : 'titles'} hidden
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#FCD34D]">
              <ShieldAlert className="w-4 h-4" />
              <span>Unrestricted 18+ Access Enabled</span>
            </span>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-[#E11D48]/10 border border-[#E11D48]/30 text-sm text-[#FDA4AF]"
        >
          {error}
        </div>
      )}

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-sm text-[#6EE7B7] flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      {pendingAction && (
        <form
          onSubmit={handlePinChallengeSubmit}
          className="bg-[#1A1216] border border-[#E11D48]/40 rounded-xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-medium text-sm">
              <Lock className="w-4 h-4 text-[#E11D48]" />
              <span>Parental PIN Required to {pendingDescription}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingAction(null);
                setPinInput('');
              }}
              className="p-1 text-[#9CA3AF] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              pattern="\d{4}"
              required
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="4-digit PIN"
              className="w-40 px-3.5 py-2 rounded-lg bg-[#0A0A0C] border border-white/20 text-sm font-mono tracking-widest text-white focus:outline-none focus:border-[#E11D48]"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white transition-colors"
            >
              Verify &amp; Apply
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: Safe Mode, Profile Mode, Maturity Ceiling */}
        <div className="lg:col-span-7 space-y-6">
          {/* Safe Mode & Profile Mode */}
          <div className="bg-[#131418] border border-white/10 rounded-xl p-5 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-medium text-white">
                  Adult Video Filter (Safe Mode)
                </h3>
                <p className="text-sm text-[#9CA3AF] mt-1">
                  Automatically excludes 18+ adult cinema from browse, search, recommendations, and playlist playback.
                </p>
              </div>
              <button
                type="button"
                disabled={busy || user.profileMode === 'kids'}
                onClick={() => {
                  const next = !parental.safeModeEnabled;
                  runProtected(!next, 'disable Safe Mode', async (pin) => {
                    await onUpdateParental({
                      safeModeEnabled: next,
                      currentPin: pin,
                    });
                  });
                }}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  parental.safeModeEnabled
                    ? 'bg-[#10B981]/20 border border-[#10B981]/40 text-[#6EE7B7]'
                    : 'bg-[#1D1F26] border border-white/15 text-white hover:bg-[#272A34]'
                } disabled:opacity-50`}
              >
                {parental.safeModeEnabled ? 'Safe Mode: ON' : 'Safe Mode: OFF'}
              </button>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-white">
                  Active Viewing Profile
                </h4>
                <span className="text-xs text-[#9CA3AF]">
                  {user.profileMode === 'kids'
                    ? 'Locked to G & PG titles'
                    : 'Standard household limits'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (user.profileMode === 'standard') return;
                    runProtected(true, 'exit Kids Safe Profile', async (pin) => {
                      await onSwitchProfileMode('standard', pin);
                    });
                  }}
                  className={`flex items-center gap-3 p-3.5 rounded-lg border text-left transition-colors ${
                    user.profileMode === 'standard'
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-[#0A0A0C] border-white/10 text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <UserCheck className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Standard Household</p>
                    <p className="text-xs text-[#9CA3AF]">
                      Follows custom rating ceiling
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (user.profileMode === 'kids') return;
                    runProtected(false, 'enable Kids Safe Profile', async () => {
                      await onSwitchProfileMode('kids');
                    });
                  }}
                  className={`flex items-center gap-3 p-3.5 rounded-lg border text-left transition-colors ${
                    user.profileMode === 'kids'
                      ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7]'
                      : 'bg-[#0A0A0C] border-white/10 text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Kids Safe Profile</p>
                    <p className="text-xs opacity-80">
                      Strictly G &amp; PG only
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-3">
              <h4 className="text-sm font-medium text-white">
                Maximum Allowed Content Rating
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {RATINGS.map((r) => {
                  const active = parental.maxRating === r.value;
                  const kidsBlocked =
                    user.profileMode === 'kids' &&
                    (r.value === 'PG-13' || r.value === '18+');
                  const isRaising =
                    RATINGS.findIndex((x) => x.value === r.value) >
                    RATINGS.findIndex((x) => x.value === parental.maxRating);

                  return (
                    <button
                      key={r.value}
                      type="button"
                      disabled={busy || kidsBlocked}
                      onClick={() =>
                        runProtected(
                          isRaising,
                          `raise rating limit to ${r.label}`,
                          async (pin) => {
                            await onUpdateParental({
                              maxRating: r.value,
                              currentPin: pin,
                            });
                          }
                        )
                      }
                      className={`p-3 rounded-lg border text-left transition-colors disabled:opacity-35 ${
                        active
                          ? 'bg-[#E11D48]/15 border-[#E11D48] text-white'
                          : 'bg-[#0A0A0C] border-white/10 text-[#D1D5DB] hover:border-white/25'
                      }`}
                    >
                      <p className="font-mono text-sm font-semibold">{r.label}</p>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">{r.summary}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Category & Keyword Blocklist */}
          <div className="bg-[#131418] border border-white/10 rounded-xl p-5 space-y-5">
            <div>
              <h3 className="font-display text-lg font-medium text-white">
                Blocked Categories &amp; Keywords
              </h3>
              <p className="text-sm text-[#9CA3AF] mt-1">
                Hide specific genres or keyword matches across all browse and playlist queries.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const blocked = parental.blockedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleCategory(cat)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      blocked
                        ? 'bg-[#E11D48]/15 border-[#E11D48]/50 text-[#FDA4AF]'
                        : 'bg-[#0A0A0C] border-white/10 text-[#D1D5DB] hover:border-white/25'
                    }`}
                  >
                    {blocked ? `Blocked: ${cat}` : cat}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddKeyword} className="flex gap-2">
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                placeholder="Block a keyword (e.g. noir, combat)..."
                className="flex-1 px-3.5 py-2 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E11D48]"
              />
              <button
                type="submit"
                disabled={busy || keywordInput.trim().length < 2}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Block Keyword</span>
              </button>
            </form>

            {parental.blockedKeywords.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {parental.blockedKeywords.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => handleRemoveKeyword(kw)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-xs text-[#E5E7EB] hover:border-[#E11D48]"
                  >
                    <span>{kw}</span>
                    <X className="w-3.5 h-3.5 text-[#9CA3AF]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Parental PIN Management */}
        <aside className="lg:col-span-5 bg-[#131418] border border-white/10 rounded-xl p-5 space-y-5 h-fit">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-[#E11D48] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-lg font-medium text-white">
                Parental PIN Lock
              </h3>
              <p className="text-sm text-[#9CA3AF] mt-1">
                {parental.hasPin
                  ? 'A 4-digit PIN is active. Disabling Safe Mode, exiting Kids Profile, or raising rating limits requires PIN verification.'
                  : 'Set a 4-digit PIN so younger viewers cannot turn off Safe Mode or unlock 18+ titles.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSavePin} className="space-y-4">
            {parental.hasPin && (
              <div>
                <label
                  htmlFor="current-pin"
                  className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
                >
                  Current 4-Digit PIN
                </label>
                <input
                  id="current-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={confirmCurrentPin}
                  onChange={(e) =>
                    setConfirmCurrentPin(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="••••"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm font-mono tracking-widest text-white focus:outline-none focus:border-[#E11D48]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="new-pin"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                {parental.hasPin ? 'New 4-Digit PIN' : 'Set 4-Digit PIN'}
              </label>
              <input
                id="new-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 2468"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm font-mono tracking-widest text-white focus:outline-none focus:border-[#E11D48]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-sm font-semibold text-white transition-colors"
            >
              {parental.hasPin ? 'Update Parental PIN' : 'Enable Parental PIN'}
            </button>
          </form>

          {parental.hasPin && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRemovePin}
              className="w-full py-2 px-4 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-[#D1D5DB] transition-colors"
            >
              Remove Parental PIN
            </button>
          )}
        </aside>
      </div>
    </section>
  );
}
