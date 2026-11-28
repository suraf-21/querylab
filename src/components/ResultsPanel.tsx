import React, { useMemo, useState } from 'react';
import {
  Braces,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Search,
  Table,
  Table2,
  Terminal
} from 'lucide-react';
import { QueryResultData } from '../types';

interface ResultsPanelProps {
  results: QueryResultData | null;
  messages: string[];
  lastError: string | null;
  onNotify: (msg: string, type: 'success' | 'info' | 'warning') => void;
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  results,
  messages,
  lastError,
  onNotify
}) => {
  const [view, setView] = useState<'table' | 'json' | 'messages'>('table');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);

  const rows = results?.rows ?? [];

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((row) =>
      Object.values(row).some((val) => String(val ?? '').toLowerCase().includes(q))
    );
  }, [rows, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const columns = useMemo(() => {
    if (results?.fields && results.fields.length > 0) return results.fields;
    if (rows.length > 0) return Object.keys(rows[0]);
    return [];
  }, [results, rows]);

  const toCsvString = (data: Record<string, unknown>[], cols: string[]) => {
    const escapeCell = (val: unknown) => {
      if (val === null || val === undefined) return '';
      const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const header = cols.map(escapeCell).join(',');
    const body = data.map((row) => cols.map((c) => escapeCell(row[c])).join(',')).join('\n');
    return `${header}\n${body}`;
  };

  const handleExport = async (format: 'csv' | 'json') => {
    if (!filteredRows.length) {
      onNotify('No rows available to export.', 'warning');
      return;
    }

    const content =
      format === 'csv'
        ? toCsvString(filteredRows, columns)
        : JSON.stringify(filteredRows, null, 2);

    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const res = await window.querylab.exportFile({
      content,
      defaultFilename: `querylab_export_${timestamp}.${format}`,
      format
    });

    if (res.ok) {
      onNotify(`Exported ${filteredRows.length} rows to ${format.toUpperCase()}.`, 'success');
    }
  };

  const handleCopyJson = () => {
    if (!filteredRows.length) {
      onNotify('No results to copy.', 'warning');
      return;
    }
    navigator.clipboard.writeText(JSON.stringify(filteredRows, null, 2));
    onNotify('Copied results to clipboard as JSON.', 'success');
  };

  return (
    <div className="flex-1 flex flex-col min-h-[140px] bg-ide-panel overflow-hidden">
      {/* Toolbar */}
      <div className="h-9 bg-ide-sidebar border-b border-ide-border px-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setView('table')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 ${
              view === 'table'
                ? 'bg-blue-600/15 text-blue-500 border border-blue-500/30'
                : 'text-ide-muted hover:text-ide-text'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Table</span>
          </button>
          <button
            onClick={() => setView('json')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 ${
              view === 'json'
                ? 'bg-blue-600/15 text-blue-500 border border-blue-500/30'
                : 'text-ide-muted hover:text-ide-text'
            }`}
          >
            <Braces className="w-3.5 h-3.5" />
            <span>JSON</span>
          </button>
          <button
            onClick={() => setView('messages')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 ${
              view === 'messages'
                ? 'bg-blue-600/15 text-blue-500 border border-blue-500/30'
                : 'text-ide-muted hover:text-ide-text'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Messages</span>
            <span className="text-[10px] font-mono px-1 rounded bg-ide-panel text-ide-muted">
              {messages.length}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative hidden sm:block">
            <Search className="w-3 h-3 text-ide-muted absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter rows..."
              className="bg-ide-bg border border-ide-border focus:border-blue-500 rounded pl-6 pr-2 py-0.5 text-xs text-ide-text placeholder:text-ide-muted focus:outline-none w-36 lg:w-48"
            />
          </div>

          <button
            onClick={handleCopyJson}
            title="Copy JSON"
            className="px-2 py-1 rounded bg-ide-panel border border-ide-border hover:bg-ide-hover text-xs text-ide-secondary flex items-center gap-1"
          >
            <Copy className="w-3 h-3" />
            <span className="hidden md:inline">Copy</span>
          </button>

          <button
            onClick={() => handleExport('csv')}
            title="Export CSV"
            className="px-2 py-1 rounded bg-ide-panel border border-ide-border hover:border-blue-500/50 hover:text-ide-text text-xs text-ide-secondary flex items-center gap-1"
          >
            <Download className="w-3 h-3 text-emerald-400" />
            <span>CSV</span>
          </button>

          <button
            onClick={() => handleExport('json')}
            title="Export JSON"
            className="px-2 py-1 rounded bg-ide-panel border border-ide-border hover:border-blue-500/50 hover:text-ide-text text-xs text-ide-secondary flex items-center gap-1"
          >
            <Download className="w-3 h-3 text-blue-400" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-auto relative bg-ide-bg">
        {view === 'messages' ? (
          <div className="p-3 font-mono text-xs space-y-1.5 select-text">
            {messages.map((m, i) => (
              <div
                key={i}
                className={m.startsWith('ERROR:') ? 'text-red-400' : 'text-ide-text'}
              >
                {m}
              </div>
            ))}
          </div>
        ) : !results ? (
          <div className="flex flex-col items-center justify-center h-full text-ide-muted gap-2 py-10">
            <Table2 className="w-8 h-8 opacity-30" />
            <p className="text-xs">Run a query to see results</p>
            <p className="text-[11px] opacity-70">Press Ctrl+Enter to execute</p>
          </div>
        ) : view === 'json' ? (
          <pre className="p-3 font-mono text-xs text-ide-text overflow-auto select-text">
            {JSON.stringify(filteredRows, null, 2)}
          </pre>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-full text-ide-muted text-xs py-8">
            {results.command} completed — 0 rows returned.
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                {columns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, idx) => (
                <tr key={idx}>
                  <td className="text-ide-muted">{(safePage - 1) * pageSize + idx + 1}</td>
                  {columns.map((col) => {
                    const val = row[col];
                    return (
                      <td key={col}>
                        {val === null || val === undefined ? (
                          <span className="italic text-ide-muted">NULL</span>
                        ) : typeof val === 'object' ? (
                          JSON.stringify(val)
                        ) : (
                          String(val)
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer */}
      <div className="h-8 bg-ide-sidebar border-t border-ide-border px-3 flex items-center justify-between text-[11px] text-ide-muted shrink-0">
        <div className="flex items-center gap-3">
          <span>{results ? `${filteredRows.length} rows` : '0 rows'}</span>
          <span>{results ? `${results.duration} ms` : '0 ms'}</span>
          <span className={lastError ? 'text-red-400' : results ? 'text-emerald-400' : ''}>
            {lastError ? 'Error' : results ? 'Success' : 'Ready'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label className="hidden sm:inline">Rows/page:</label>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="bg-ide-panel border border-ide-border rounded px-1.5 py-0.5 text-[11px] text-ide-text focus:outline-none"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span className="font-mono">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-0.5 rounded hover:bg-ide-hover disabled:opacity-30"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-0.5 rounded hover:bg-ide-hover disabled:opacity-30"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};