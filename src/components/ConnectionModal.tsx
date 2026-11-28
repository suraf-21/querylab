import React, { useState } from 'react';
import { Activity, Server, Trash2, X } from 'lucide-react';
import { ConnectionProfile } from '../types';

interface ConnectionModalProps {
  isOpen: boolean;
  savedProfiles: ConnectionProfile[];
  onClose: () => void;
  onConnect: (profile: ConnectionProfile, saveProfile: boolean) => Promise<void>;
  onDeleteProfile: (id: string) => void;
}

export const ConnectionModal: React.FC<ConnectionModalProps> = ({
  isOpen,
  savedProfiles,
  onClose,
  onConnect,
  onDeleteProfile
}) => {
  const [name, setName] = useState('Local PostgreSQL');
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState(5432);
  const [database, setDatabase] = useState('postgres');
  const [user, setUser] = useState('postgres');
  const [password, setPassword] = useState('');
  const [ssl, setSsl] = useState(false);
  const [saveProfile, setSaveProfile] = useState(true);
  const [testing, setTesting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isOpen) return null;

  const loadProfile = (p: ConnectionProfile) => {
    setName(p.name);
    setHost(p.host);
    setPort(p.port);
    setDatabase(p.database);
    setUser(p.user);
    setPassword(p.password);
    setSsl(Boolean(p.ssl));
    setStatusBanner(null);
  };

  const resetForm = () => {
    setName('');
    setHost('localhost');
    setPort(5432);
    setDatabase('postgres');
    setUser('postgres');
    setPassword('');
    setSsl(false);
    setStatusBanner(null);
  };

  const buildPayload = (): ConnectionProfile => ({
    id: 'conn_' + Date.now(),
    name: name.trim() || `${user}@${host}/${database}`,
    host: host.trim() || 'localhost',
    port: Number(port) || 5432,
    database: database.trim() || 'postgres',
    user: user.trim() || 'postgres',
    password,
    ssl
  });

  const handleTest = async () => {
    setTesting(true);
    setStatusBanner(null);
    const res = await window.querylab.testConnection(buildPayload());
    setTesting(false);
    if (res.ok) {
      setStatusBanner({
        ok: true,
        text: `Connected (${res.latencyMs}ms) — ${res.version}`
      });
    } else {
      setStatusBanner({ ok: false, text: res.error || 'Connection test failed' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnecting(true);
    setStatusBanner(null);
    try {
      await onConnect(buildPayload(), saveProfile);
    } catch (err: unknown) {
      setStatusBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to connect'
      });
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
      <div className="bg-ide-panel border border-ide-border rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-4 py-3 border-b border-ide-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-blue-500" />
            <h3 className="font-semibold text-sm">PostgreSQL Connection Manager</h3>
          </div>
          <button onClick={onClose} className="text-ide-muted hover:text-ide-text">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Saved Connections Sidebar */}
          <div className="w-full md:w-60 bg-ide-sidebar border-b md:border-b-0 md:border-r border-ide-border p-2.5 flex flex-col gap-1.5 overflow-y-auto">
            <div className="flex items-center justify-between px-1 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-ide-muted">
                Saved Connections
              </span>
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] text-blue-500 hover:underline"
              >
                + New
              </button>
            </div>
            {savedProfiles.length === 0 ? (
              <p className="text-[11px] text-ide-muted px-1 py-4">No saved connections yet.</p>
            ) : (
              savedProfiles.map((p) => (
                <div
                  key={p.id}
                  onClick={() => loadProfile(p)}
                  className="group flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-ide-hover cursor-pointer text-xs"
                >
                  <div className="truncate">
                    <div className="font-medium text-ide-text truncate">{p.name}</div>
                    <div className="text-[10px] font-mono text-ide-muted truncate">
                      {p.host}:{p.port}/{p.database}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteProfile(p.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-ide-muted hover:text-red-400 p-1"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Form Fields */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-ide-secondary mb-1 font-medium">Connection Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Local Development"
                  className="w-full bg-ide-bg border border-ide-border rounded-md px-3 py-1.5 text-ide-text focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-ide-secondary mb-1 font-medium">Host</label>
                <input
                  type="text"
                  required
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  className="w-full bg-ide-bg border border-ide-border rounded-md px-3 py-1.5 font-mono text-ide-text focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-ide-secondary mb-1 font-medium">Port</label>
                <input
                  type="number"
                  required
                  value={port}
                  onChange={(e) => setPort(Number(e.target.value))}
                  className="w-full bg-ide-bg border border-ide-border rounded-md px-3 py-1.5 font-mono text-ide-text focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-ide-secondary mb-1 font-medium">Database</label>
                <input
                  type="text"
                  required
                  value={database}
                  onChange={(e) => setDatabase(e.target.value)}
                  className="w-full bg-ide-bg border border-ide-border rounded-md px-3 py-1.5 font-mono text-ide-text focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-ide-secondary mb-1 font-medium">Username</label>
                <input
                  type="text"
                  required
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
                  className="w-full bg-ide-bg border border-ide-border rounded-md px-3 py-1.5 font-mono text-ide-text focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-ide-secondary mb-1 font-medium">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-ide-bg border border-ide-border rounded-md px-3 py-1.5 font-mono text-ide-text focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-ide-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ssl}
                    onChange={(e) => setSsl(e.target.checked)}
                    className="rounded border-ide-border text-blue-600 focus:ring-0"
                  />
                  <span>Use SSL (for cloud databases like Neon, Supabase, RDS)</span>
                </label>
              </div>
            </div>

            {statusBanner && (
              <div
                className={`p-2.5 rounded-md border text-xs font-mono ${
                  statusBanner.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/30 bg-red-500/10 text-red-300'
                }`}
              >
                {statusBanner.text}
              </div>
            )}
          </div>
        </form>

        <div className="px-4 py-3 bg-ide-sidebar border-t border-ide-border flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="px-3 py-1.5 rounded-md bg-ide-panel border border-ide-border hover:border-blue-500 text-xs font-medium text-ide-text flex items-center gap-1.5 disabled:opacity-50"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
            <span>{testing ? 'Testing...' : 'Test Connection'}</span>
          </button>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-ide-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={saveProfile}
                onChange={(e) => setSaveProfile(e.target.checked)}
                className="rounded border-ide-border text-blue-600 focus:ring-0"
              />
              <span>Save Profile</span>
            </label>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md hover:bg-ide-hover text-xs text-ide-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={connecting}
              onClick={handleSubmit}
              className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-50"
            >
              {connecting ? 'Connecting...' : 'Connect'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};