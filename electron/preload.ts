import { contextBridge, ipcRenderer } from 'electron';

export interface ConnectionPayload {
  id: string;
  name: string;
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean;
}

contextBridge.exposeInMainWorld('querylab', {
  testConnection: (cfg: ConnectionPayload) => ipcRenderer.invoke('db:test', cfg),
  connect: (cfg: ConnectionPayload) => ipcRenderer.invoke('db:connect', cfg),
  disconnect: () => ipcRenderer.invoke('db:disconnect'),
  runQuery: (sql: string) => ipcRenderer.invoke('db:run-query', sql),
  cancelQuery: () => ipcRenderer.invoke('db:cancel-query'),
  exportFile: (payload: { content: string; defaultFilename: string; format: 'csv' | 'json' }) =>
    ipcRenderer.invoke('file:export', payload)
});