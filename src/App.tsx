import React, { useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  CheckCircle2,
  ChevronDown,
  Database,
  FileCode2,
  History,
  Loader2,
  Moon,
  PanelLeft,
  Play,
  Plus,
  Square,
  Sun,
  Trash2,
  X,
  XCircle
} from 'lucide-react';
import { ConnectionProfile, HistoryEntry, QueryTab } from './types';
import { SqlEditor } from './components/SqlEditor';
import { ResultsPanel } from './components/ResultsPanel';
import { ConnectionModal } from './components/ConnectionModal';
import { formatSqlQuery } from './utils/sqlFormat';

const STORAGE_KEY = 'querylab_desktop_v1';

const INITIAL_SQL = `-- Connect to a PostgreSQL instance from the top toolbar, then press Ctrl+Enter to run.\nSELECT NOW() AS server_time, current_database() AS database, version();\n`;

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarView, setSidebarView] = useState<'tabs' | 'history'>('tabs');

  const [savedProfiles, setSavedProfiles] = useState<ConnectionProfile[]>([]);
  const [activeConnection, setActiveConnection] = useState<ConnectionProfile | null>(null);
  const [pgVersion, setPgVersion] = useState<string>('—');
  const [isConnModalOpen, setIsConnModalOpen] = useState(false);

  const [tabs, setTabs] = useState<QueryTab[]>([
    {
      id: 'tab_1',
      title: 'query_1.sql',
      sql: INITIAL_SQL,
      dirty: false,
      results: null,
      messages: ['Ready. Connect to PostgreSQL to execute SQL queries.']
    }
  ]);
  const [activeTabId, setActiveTabId] = useState('tab_1');
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const [isRunning, setIsRunning] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState({ line: 1, column: 1 });
  const [editorHeightPct, setEditorHeightPct] = useState(48);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'info' | 'warning' } | null>(null);

  const workspaceRef = useRef<HTMLDivElement>(null);

  // Hydrate persisted tabs, history, theme, and saved connection profiles
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.theme) setTheme(parsed.theme);
      if (Array.isArray(parsed.savedProfiles)) setSavedProfiles(parsed.savedProfiles);
      if (Array.isArray(parsed.history)) setHistory(parsed.history);
      if (Array.isArray(parsed.tabs) && parsed.tabs.length > 0) {
        setTabs(parsed.tabs.map((t: QueryTab) => ({ ...t, results: null })));
        if (parsed.activeTabId) setActiveTabId(parsed.activeTabId);
      }
    } catch {
      // Ignore corrupt local storage
    }
  }, []);

  // Persist lightweight app state
  useEffect(() => {
    try {
      const serializableTabs = tabs.map(({ id, title, sql, dirty, messages }) => ({
        id,
        title,
        sql,
        dirty,
        results: null,
        messages
      }));
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme,
          savedProfiles,
          history,
          tabs: serializableTabs,
          activeTabId
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [theme, savedProfiles, history, tabs, activeTabId]);

  useEffect(() => {
    document.documentElement.className = theme;
  }, [theme]);

  const notify = (msg: string, type: 'success' | 'info' | 'warning' = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const updateTab = (id: string, patch: Partial<QueryTab>) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const createTab = (title?: string, sql?: string) => {
    const id = 'tab_' + Date.now();
    const newTab: QueryTab = {
      id,
      title: title || `query_${tabs.length + 1}.sql`,
      sql: sql ?? '-- New query\n',
      dirty: false,
      results: null,
      messages: ['Ready.']
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(id);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      updateTab(id, { title: 'query_1.sql', sql: '', dirty: false, results: null, messages: ['Ready.'] });
      return;
    }
    const idx = tabs.findIndex((t) => t.id === id);
    const nextTabs = tabs.filter((t) => t.id !== id);
    setTabs(nextTabs);
    if (activeTabId === id) {
      setActiveTabId(nextTabs[Math.max(0, idx - 1)].id);
    }
  };

  const handleConnect = async (profile: ConnectionProfile, saveProfile: boolean) => {
    const res = await window.querylab.connect(profile);
    if (!res.ok) {
      throw new Error(res.error || 'Failed to connect to PostgreSQL');
    }

    setActiveConnection(profile);
    setPgVersion(res.version || 'PostgreSQL');
    if (saveProfile) {
      setSavedProfiles((prev) => {
        const filtered = prev.filter((p) => p.name !== profile.name);
        return [profile, ...filtered];
      });
    }
    setIsConnModalOpen(false);
    notify(`Connected to ${profile.name} (${profile.database})`, 'success');
  };

  const handleDisconnect = async () => {
    await window.querylab.disconnect();
    setActiveConnection(null);
    setPgVersion('—');
    notify('Disconnected from PostgreSQL.', 'info');
  };

  const handleRunQuery = async () => {
    if (!activeConnection) {
      notify('Connect to a PostgreSQL database first.', 'warning');
      setIsConnModalOpen(true);
      return;
    }
    const sqlToRun = activeTab.sql.trim();
    if (!sqlToRun) {
      notify('Editor is empty.', 'warning');
      return;
    }

    setIsRunning(true);
    setLastError(null);
    updateTab(activeTab.id, { messages: ['Executing query...'] });

    const res = await window.querylab.runQuery(sqlToRun);
    setIsRunning(false);

    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (res.ok) {
      const rowCount = res.rowCount ?? 0;
      const duration = res.duration ?? 0;
      updateTab(activeTab.id, {
        dirty: false,
        results: {
          rows: res.rows ?? [],
          fields: res.fields ?? [],
          rowCount,
          command: res.command ?? 'QUERY',
          duration
        },
        messages: [`${res.command || 'Query'} succeeded in ${duration} ms (${rowCount} rows).`]
      });

      setHistory((prev) => [
        {
          id: 'h_' + Date.now(),
          sql: sqlToRun,
          status: 'success',
          duration,
          rowCount,
          time: timeLabel,
          connectionName: activeConnection.name
        },
        ...prev.slice(0, 99)
      ]);
    } else {
      const errMsg = res.error || 'Query failed';
      setLastError(errMsg);
      updateTab(activeTab.id, {
        results: null,
        messages: [`ERROR: ${errMsg}`]
      });

      setHistory((prev) => [
        {
          id: 'h_' + Date.now(),
          sql: sqlToRun,
          status: 'error',
          duration: res.duration ?? 0,
          rowCount: 0,
          time: timeLabel,
          connectionName: activeConnection.name
        },
        ...prev.slice(0, 99)
      ]);
    }
  };

  const handleCancelQuery = async () => {
    const res = await window.querylab.cancelQuery();
    if (res.ok) {
      notify('Cancellation signal sent to PostgreSQL.', 'info');
    }
  };

  const handleFormatSql = () => {
    const formatted = formatSqlQuery(activeTab.sql);
    updateTab(activeTab.id, { sql: formatted, dirty: true });
    notify('SQL formatted.', 'info');
  };

  // Drag-resize split pane between Editor and Results
  const startVerticalResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const onMove = (moveEvent: MouseEvent) => {
      if (!workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const pct = ((moveEvent.clientY - rect.top) / rect.height) * 100;
      setEditorHeightPct(Math.max(20, Math.min(80, pct)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Global keyboard shortcuts (Ctrl+T, Ctrl+B)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        createTab();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-ide-bg text-ide-text">
      {/* Main Content Area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Sidebar */}
        {sidebarOpen && (
          <aside className="w-60 bg-ide-sidebar border-r border-ide-border flex flex-col shrink-0 min-h-0">
            <div className="p-2.5 border-b border-ide-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
                  <Database className="w-3 h-3 text-blue-500" />
                </div>
                <span className="font-semibold text-xs tracking-tight">QueryLab</span>
              </div>
              <button
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                title="Toggle Theme"
                className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="p-2 border-b border-ide-border">
              <button
                onClick={() => createTab()}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Query</span>
              </button>
            </div>

            <nav className="p-2 space-y-0.5 border-b border-ide-border">
              <button
                onClick={() => setSidebarView('tabs')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-medium ${
                  sidebarView === 'tabs'
                    ? 'bg-blue-600/15 text-blue-400'
                    : 'text-ide-secondary hover:bg-ide-hover hover:text-ide-text'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>Open Tabs</span>
                <span className="ml-auto text-[10px] font-mono text-ide-muted">{tabs.length}</span>
              </button>
              <button
                onClick={() => setSidebarView('history')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-medium ${
                  sidebarView === 'history'
                    ? 'bg-blue-600/15 text-blue-400'
                    : 'text-ide-secondary hover:bg-ide-hover hover:text-ide-text'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Query History</span>
                <span className="ml-auto text-[10px] font-mono text-ide-muted">{history.length}</span>
              </button>
            </nav>

            <div className="flex-1 overflow-y-auto p-2 space-y-1 text-xs">
              {sidebarView === 'tabs' ? (
                tabs.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setActiveTabId(t.id)}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded cursor-pointer ${
                      t.id === activeTab.id
                        ? 'bg-ide-hover text-ide-text font-medium'
                        : 'text-ide-secondary hover:bg-ide-hover/60'
                    }`}
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span className="truncate">{t.title}</span>
                  </div>
                ))
              ) : history.length === 0 ? (
                <div className="py-8 text-center text-[11px] text-ide-muted">
                  No queries executed yet.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between px-1 mb-1">
                    <span className="text-[10px] uppercase tracking-wider text-ide-muted font-semibold">
                      Recent Runs
                    </span>
                    <button
                      onClick={() => setHistory([])}
                      className="text-[10px] text-red-400 hover:underline flex items-center gap-0.5"
                    >
                      <Trash2 className="w-2.5 h-2.5" /> Clear
                    </button>
                  </div>
                  {history.map((h) => (
                    <div
                      key={h.id}
                      onClick={() => createTab('history.sql', h.sql)}
                      className="px-2 py-1.5 rounded cursor-pointer hover:bg-ide-hover border border-transparent hover:border-ide-border"
                    >
                      <div className="flex items-center gap-1.5 mb-0.5">
                        {h.status === 'success' ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        ) : (
                          <XCircle className="w-3 h-3 text-red-400 shrink-0" />
                        )}
                        <span className="font-mono text-[11px] text-ide-text truncate">{h.sql}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-ide-muted pl-4">
                        <span>{h.time}</span>
                        <span>{h.duration}ms</span>
                        <span>{h.rowCount} rows</span>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </aside>
        )}

        {/* Workspace */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-ide-bg overflow-hidden">
          {/* Top Toolbar */}
          <div className="h-10 bg-ide-panel border-b border-ide-border px-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSidebarOpen((v) => !v)}
                title="Toggle Sidebar (Ctrl+B)"
                className="p-1.5 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
              >
                <PanelLeft className="w-4 h-4" />
              </button>

              <div className="h-5 w-px bg-ide-border" />

              <button
                onClick={() => setIsConnModalOpen(true)}
                className="flex items-center gap-2 px-2.5 py-1 rounded bg-ide-bg border border-ide-border hover:border-blue-500/50 text-xs"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeConnection ? 'bg-emerald-500' : 'bg-slate-500'
                  }`}
                />
                <span className="font-medium text-ide-text truncate max-w-[150px]">
                  {activeConnection ? activeConnection.name : 'Connect PostgreSQL'}
                </span>
                {activeConnection && (
                  <span className="text-[10px] font-mono text-ide-muted">
                    {activeConnection.database}
                  </span>
                )}
                <ChevronDown className="w-3 h-3 text-ide-muted" />
              </button>

              {activeConnection && (
                <button
                  onClick={handleDisconnect}
                  className="text-[11px] text-ide-muted hover:text-red-400 px-1.5 py-1"
                >
                  Disconnect
                </button>
              )}

              <div className="h-5 w-px bg-ide-border" />

              <button
                onClick={handleRunQuery}
                disabled={isRunning}
                title="Run Query (Ctrl+Enter)"
                className="flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run</span>
                <kbd className="hidden md:inline text-[10px] font-mono opacity-80 ml-0.5">Ctrl+↵</kbd>
              </button>

              <button
                onClick={handleCancelQuery}
                disabled={!isRunning}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-ide-bg border border-ide-border text-xs font-medium text-ide-muted disabled:opacity-40 enabled:hover:border-red-500 enabled:hover:text-red-400"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Cancel</span>
              </button>

              <div className="h-5 w-px bg-ide-border" />

              <button
                onClick={handleFormatSql}
                className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-ide-hover text-xs font-medium text-ide-text"
              >
                <AlignLeft className="w-3.5 h-3.5 text-blue-500" />
                <span>Format</span>
              </button>
            </div>
          </div>

          {/* Query Tabs Bar */}
          <div className="h-9 bg-ide-sidebar border-b border-ide-border flex items-center px-1 shrink-0 overflow-x-auto">
            {tabs.map((tab) => {
              const active = tab.id === activeTab.id;
              return (
                <div
                  key={tab.id}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`group flex items-center gap-2 px-3 h-full text-xs cursor-pointer border-t-2 border-r border-ide-border shrink-0 ${
                    active
                      ? 'bg-ide-bg border-t-blue-500 text-ide-text font-medium'
                      : 'bg-ide-sidebar border-t-transparent text-ide-muted hover:text-ide-text hover:bg-ide-hover/60'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="truncate max-w-[140px]">
                    {tab.title}
                    {tab.dirty ? ' •' : ''}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tab.id);
                    }}
                    className="ml-1 p-0.5 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text opacity-0 group-hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
            <button
              onClick={() => createTab()}
              title="New Query Tab (Ctrl+T)"
              className="p-1.5 ml-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Split Editor + Results */}
          <div ref={workspaceRef} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div style={{ height: `${editorHeightPct}%` }} className="min-h-[120px] shrink-0">
              <SqlEditor
                value={activeTab.sql}
                theme={theme}
                onChange={(val) => updateTab(activeTab.id, { sql: val, dirty: true })}
                onRunQuery={handleRunQuery}
                onCursorChange={(line, column) => setCursorPos({ line, column })}
              />
            </div>

            <div
              onMouseDown={startVerticalResize}
              className="h-1 cursor-row-resize bg-ide-sidebar border-t border-ide-border hover:bg-blue-500 transition-colors shrink-0"
            />

            <ResultsPanel
              results={activeTab.results}
              messages={activeTab.messages}
              lastError={lastError}
              onNotify={notify}
            />
          </div>
        </main>
      </div>

      {/* Status Bar */}
      <footer className="h-[26px] shrink-0 bg-ide-sidebar border-t border-ide-border px-3 flex items-center justify-between text-[11px] font-mono text-ide-muted">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                activeConnection ? 'bg-emerald-500' : 'bg-slate-500'
              }`}
            />
            <span className="truncate">
              {activeConnection
                ? `${activeConnection.user}@${activeConnection.host}:${activeConnection.port}`
                : 'Disconnected'}
            </span>
          </div>
          <span>|</span>
          <span>{activeConnection ? activeConnection.database : '—'}</span>
          <span className="hidden md:inline">|</span>
          <span className="hidden md:inline">{pgVersion}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isRunning ? (
            <span className="flex items-center gap-1 text-amber-400">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Running...</span>
            </span>
          ) : lastError ? (
            <span className="flex items-center gap-1 text-red-400">
              <XCircle className="w-3 h-3" />
              <span>Error</span>
            </span>
          ) : (
            <span className="flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3 h-3" />
              <span>Ready</span>
            </span>
          )}
          <span>|</span>
          <span>PostgreSQL SQL</span>
          <span>|</span>
          <span>
            Ln {cursorPos.line}, Col {cursorPos.column}
          </span>
        </div>
      </footer>

      {/* Connection Manager Modal */}
      <ConnectionModal
        isOpen={isConnModalOpen}
        savedProfiles={savedProfiles}
        onClose={() => setIsConnModalOpen(false)}
        onConnect={handleConnect}
        onDeleteProfile={(id) => setSavedProfiles((prev) => prev.filter((p) => p.id !== id))}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-9 right-4 z-50 px-4 py-2 rounded-lg border border-blue-500/40 bg-ide-panel shadow-xl text-xs font-medium text-ide-text">
          {toast.msg}
        </div>
      )}
    </div>
  );
}