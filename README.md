# LM Studio Preset Manager

A full-stack application to manage LM Studio presets locally and from the hub. It provides a visual interface to browse, edit, and sync presets directly with your LM Studio configuration.

## Features

- **Local Presets**: List, view, edit, and save presets in your `config-presets` directory.
- **Hub Presets**: Manage downloaded hub presets and pull new ones via the `lms` CLI.
- **Automatic Path Detection**: Automatically detects LM Studio paths on Linux and WSL (e.g., `/mnt/c/Users/.../.cache/lm-studio`).
- **Sync Disk**: Refresh the UI with the latest files from your actual filesystem.
- **Dry-run Support**: Preview changes before they are written to disk.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/)
- [pnpm](https://pnpm.io/) (preferred) or npm
- [LM Studio](https://lmstudio.ai/) installed

### Installation

```bash
pnpm install
```

### Development

Start both the backend server and the frontend development server with a single command:

```bash
pnpm run dev
```

The application will be available at `http://localhost:5173`. The frontend proxies API requests to the Express server running on port 3001.

## Scripts

- `pnpm run dev`: Starts both the client and server using `concurrently`.
- `pnpm run server`: Starts only the Express backend (`server/index.js`).
- `pnpm run client`: Starts only the Vite frontend.
- `pnpm run build`: Builds the application for production.

## Configuration

The server automatically attempts to detect your LM Studio root directory. You can manually override this by setting the `LMSTUDIO_ROOT` environment variable:

```bash
export LMSTUDIO_ROOT='/path/to/lm-studio'
pnpm run dev
```