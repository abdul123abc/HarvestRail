import React, { useState } from 'react';
import { Keypair } from '@solana/web3.js';
import { X, Wallet } from 'lucide-react';
import { ActorRole } from '../lib/protocol';
import { serializeKeypair } from '../lib/solanaKeys';
import { detectBrowserWallet, fetchDevnetBalanceSol } from '../lib/solanaRpc';

interface WalletModalProps {
  open: boolean;
  onClose: () => void;
  onRegisterActor: (
    wallet: string,
    displayName: string,
    role: ActorRole,
    secretKeyJson?: string
  ) => Promise<void>;
}

export const WalletModal: React.FC<WalletModalProps> = ({
  open,
  onClose,
  onRegisterActor,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<ActorRole>('Farmer');
  const [generatedKp, setGeneratedKp] = useState<Keypair>(() => Keypair.generate());
  const [customPubkey, setCustomPubkey] = useState(() => generatedKp.publicKey.toBase58());
  const [isBrowserConnected, setIsBrowserConnected] = useState(false);
  const [browserWalletStatus, setBrowserWalletStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const detected = detectBrowserWallet();

  const handleGenerateFresh = () => {
    const kp = Keypair.generate();
    setGeneratedKp(kp);
    setCustomPubkey(kp.publicKey.toBase58());
    setIsBrowserConnected(false);
    setBrowserWalletStatus('');
  };

  const handleConnectBrowserWallet = async () => {
    if (!detected.provider) {
      setBrowserWalletStatus(
        'No Phantom or Solflare extension detected in this browser. A real Ed25519 keypair has been generated below.'
      );
      return;
    }
    try {
      const res = await detected.provider.connect();
      const pubkey = res.publicKey.toBase58();
      setCustomPubkey(pubkey);
      setIsBrowserConnected(true);
      try {
        const bal = await fetchDevnetBalanceSol(pubkey);
        setBrowserWalletStatus(`Connected ${detected.name}: ${pubkey} (${bal.toFixed(4)} Devnet SOL)`);
      } catch {
        setBrowserWalletStatus(`Connected ${detected.name}: ${pubkey}`);
      }
    } catch (err) {
      setBrowserWalletStatus(err instanceof Error ? err.message : 'Wallet connection cancelled.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const secretJson =
        !isBrowserConnected && customPubkey === generatedKp.publicKey.toBase58()
          ? serializeKeypair(generatedKp)
          : undefined;
      await onRegisterActor(customPubkey, displayName, role, secretJson);
      setDisplayName('');
      handleGenerateFresh();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="wallet-modal-title" className="text-base font-bold text-slate-900">
            Register or Connect Actor Wallet
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={handleConnectBrowserWallet}
            className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 inline-flex items-center justify-center gap-2"
          >
            <Wallet className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>
              {detected.available
                ? `Connect ${detected.name} Browser Wallet`
                : 'Detect Browser Solana Wallet (Phantom / Solflare)'}
            </span>
          </button>
          {browserWalletStatus && (
            <p className="text-xs text-slate-600 break-all">{browserWalletStatus}</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-slate-200">
          <div>
            <label htmlFor="reg-display-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Actor Display Name
            </label>
            <input
              id="reg-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Kaduna Maize Collective"
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="reg-role" className="block text-xs font-semibold text-slate-700 mb-1">
              Account Role
            </label>
            <select
              id="reg-role"
              value={role}
              onChange={(e) => setRole(e.target.value as ActorRole)}
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="Farmer">Farmer (Self-Register)</option>
              <option value="Buyer">Buyer (Self-Register)</option>
              <option value="Verifier">Verifier (Blocked without Admin Approval)</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="reg-pubkey" className="block text-xs font-semibold text-slate-700">
                Ed25519 Solana Public Key
              </label>
              <button
                type="button"
                onClick={handleGenerateFresh}
                className="text-[11px] font-medium text-emerald-800 hover:underline"
              >
                Generate New Keypair
              </button>
            </div>
            <input
              id="reg-pubkey"
              type="text"
              value={customPubkey}
              onChange={(e) => {
                setCustomPubkey(e.target.value);
                setIsBrowserConnected(false);
              }}
              className="w-full min-h-[40px] px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900 disabled:opacity-50"
            >
              {submitting ? 'Signing & Registering...' : 'Register Wallet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
