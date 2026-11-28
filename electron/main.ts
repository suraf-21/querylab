import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Client, Pool, PoolClient } from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface PgConnectionConfig {
  id: string;
  name: string;
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean;
}

let mainWindow: BrowserWindow | null = null;
let activePool: Pool | null = null;
let activeConfig: PgConnectionConfig | null = null;
let activeBackendPid: number | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#0B1120',
    title: 'QueryLab — PostgreSQL SQL Editor',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', async () => {
  if (activePool) {
    await activePool.end().catch(() => {});
    activePool = null;
  }
  if (process.platform !== 'darwin') app.quit();
});

function buildPgOptions(cfg: PgConnectionConfig) {
  return {
    host: cfg.host,
    port: Number(cfg.port) || 5432,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    ssl: cfg.ssl ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 8000
  };
}

// Test PostgreSQL connection without saving it as active
ipcMain.handle('db:test', async (_event, cfg: PgConnectionConfig) => {
  const client = new Client(buildPgOptions(cfg));
  const start = Date.now();
  try {
    await client.connect();
    const res = await client.query('SELECT version()');
    const ms = Date.now() - start;
    await client.end();
    return {
      ok: true,
      latencyMs: ms,
      version: String(res.rows[0]?.version || 'PostgreSQL').split(',')[0]
    };
  } catch (err: unknown) {
    await client.end().catch(() => {});
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to connect'
    };
  }
});

// Connect and keep a pooled connection in the main process
ipcMain.handle('db:connect', async (_event, cfg: PgConnectionConfig) => {
  try {
    if (activePool) {
      await activePool.end().catch(() => {});
      activePool = null;
    }

    const pool = new Pool({ ...buildPgOptions(cfg), max: 5 });
    const client = await pool.connect();
    const res = await client.query('SELECT version()');
    client.release();

    activePool = pool;
    activeConfig = cfg;

    return {
      ok: true,
      version: String(res.rows[0]?.version || 'PostgreSQL').split(',')[0]
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Connection failed'
    };
  }
});

// Disconnect active pool
ipcMain.handle('db:disconnect', async () => {
  if (activePool) {
    await activePool.end().catch(() => {});
    activePool = null;
  }
  activeConfig = null;
  activeBackendPid = null;
  return { ok: true };
});

// Execute SQL query and track backend PID so it can be cancelled
ipcMain.handle('db:run-query', async (_event, sql: string) => {
  if (!activePool) {
    return { ok: false, error: 'Not connected to a PostgreSQL database.' };
  }

  let client: PoolClient | null = null;
  const start = performance.now();

  try {
    client = await activePool.connect();
    const pidRes = await client.query('SELECT pg_backend_pid() AS pid');
    activeBackendPid = pidRes.rows[0]?.pid ?? null;

    const result = await client.query(sql);
    const duration = Math.round(performance.now() - start);

    // Handle multi-statement scripts by taking the last result object if an array is returned
    const finalResult = Array.isArray(result) ? result[result.length - 1] : result;

    return {
      ok: true,
      rows: finalResult?.rows ?? [],
      fields: (finalResult?.fields ?? []).map((f) => f.name),
      rowCount: finalResult?.rowCount ?? (finalResult?.rows?.length ?? 0),
      command: finalResult?.command ?? 'QUERY',
      duration
    };
  } catch (err: unknown) {
    const duration = Math.round(performance.now() - start);
    return {
      ok: false,
      duration,
      error: err instanceof Error ? err.message : 'Query execution error'
    };
  } finally {
    activeBackendPid = null;
    if (client) client.release();
  }
});

// Cancel currently running PostgreSQL backend query via pg_cancel_backend
ipcMain.handle('db:cancel-query', async () => {
  if (!activePool || !activeBackendPid) {
    return { ok: false, error: 'No active query to cancel.' };
  }
  try {
    await activePool.query('SELECT pg_cancel_backend($1)', [activeBackendPid]);
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Cancel failed'
    };
  }
});

// Native Save Dialog for CSV and JSON export
ipcMain.handle(
  'file:export',
  async (_event, payload: { content: string; defaultFilename: string; format: 'csv' | 'json' }) => {
    if (!mainWindow) return { ok: false };

    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: `Export Results as ${payload.format.toUpperCase()}`,
      defaultPath: payload.defaultFilename,
      filters:
        payload.format === 'csv'
          ? [{ name: 'CSV Files', extensions: ['csv'] }]
          : [{ name: 'JSON Files', extensions: ['json'] }]
    });

    if (canceled || !filePath) return { ok: false, canceled: true };

    await fs.writeFile(filePath, payload.content, 'utf-8');
    return { ok: true, filePath };
  }
);