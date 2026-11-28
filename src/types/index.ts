export interface ConnectionProfile {
  id: string;
  name: string;
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean;
}

export interface QueryResultData {
  rows: Record<string, unknown>[];
  fields: string[];
  rowCount: number;
  command: string;
  duration: number;
}

export interface QueryTab {
  id: string;
  title: string;
  sql: string;
  dirty: boolean;
  results: QueryResultData | null;
  messages: string[];
}

export interface HistoryEntry {
  id: string;
  sql: string;
  status: 'success' | 'error';
  duration: number;
  rowCount: number;
  time: string;
  connectionName: string;
}

declare global {
  interface Window {
    querylab: {
      testConnection: (cfg: ConnectionProfile) => Promise<{ ok: boolean; latencyMs?: number; version?: string; error?: string }>;
      connect: (cfg: ConnectionProfile) => Promise<{ ok: boolean; version?: string; error?: string }>;
      disconnect: () => Promise<{ ok: boolean }>;
      runQuery: (sql: string) => Promise<{
        ok: boolean;
        rows?: Record<string, unknown>[];
        fields?: string[];
        rowCount?: number;
        command?: string;
        duration?: number;
        error?: string;
      }>;
      cancelQuery: () => Promise<{ ok: boolean; error?: string }>;
      exportFile: (payload: {
        content: string;
        defaultFilename: string;
        format: 'csv' | 'json';
      }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
    };
  }
}