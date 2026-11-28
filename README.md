# QueryLab

A lightweight, focused desktop PostgreSQL SQL query editor built with Electron, React, TypeScript, Monaco Editor, and `pg`.

## Features

- **PostgreSQL Connection Manager:** Connect to local or SSL-enabled cloud PostgreSQL instances, test connections, and save connection profiles.
- **Monaco SQL Editor:** Multi-tab SQL editing with syntax highlighting, keyword autocomplete, SQL formatting, and dark/light themes.
- **Query Execution & Cancellation:** Run full scripts or selected statements (`pg` in Electron's main process) and cancel running queries via `pg_cancel_backend`.
- **Results Viewer:** Inspect query results in paginated **Table**, formatted **JSON**, and **Messages** views with live row filtering.
- **Query History:** Automatically logs executed queries with timestamps, duration, and row counts.
- **Export:** Save query results directly to **CSV** or **JSON** files.

## Tech Stack

- **Desktop & Backend:** Electron, Node.js, `pg` (node-postgres)
- **Frontend:** React, TypeScript, Monaco Editor, Tailwind CSS, Lucide Icons, Vite

## Getting Started

### Prerequisites
- Node.js 18+
- A running PostgreSQL instance

### Installation & Development

```bash
git clone [https://github.com/](https://github.com/)<your-username>/querylab.git
cd querylab
npm install
npm run dev
