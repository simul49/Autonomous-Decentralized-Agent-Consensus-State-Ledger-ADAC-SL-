# ADAC-SL: Autonomous Decentralized Agent Consensus & State Ledger

**Cryptographically verifiable consensus engine with Merkle-DAG state ledger for autonomous multi-agent networks.**

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-009688.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg)](https://react.dev)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌──────────┐     ┌─────────────────┐
│  Frontend   │────▶│   FastAPI    │────▶│  MySQL   │     │  AI Providers   │
│  React 18   │◀────│   Backend    │◀────│ ADACSL   │     │ ┌─────────────┐ │
│  Vite 5     │     │   :8001      │     │  :3306   │     │ │  DeepSeek   │ │
│  :5173      │     │  WebSocket   │     │          │     │ │  Qwen       │ │
└─────────────┘     └──────────────┘     └──────────┘     │ │  Hunyuan    │ │
                                                          │ └─────────────┘ │
                                                          └─────────────────┘
```

## How It Works

### Consensus Pipeline (4-Stage Execution)

| Stage | Description |
|-------|-------------|
| **1. State Ingestion** | Captures task input, SHA-256 hashes current state, links to parent block |
| **2. Dual-Execution** | Two independent AI workers (DeepSeek + Qwen) execute the same task in parallel |
| **3. Byzantine Audit** | Third AI (Hunyuan) compares outputs using Jaccard similarity + semantic distance |
| **4. Consensus & Commit** | Score = 40% audit + 60% structural match; ≥0.80 threshold commits to Merkle-DAG |

### Key Features

- **Merkle-DAG Ledger** — SHA-256 chained blocks are tamper-evident; modifying any block breaks the chain
- **Byzantine Fault Tolerance** — Dual independent execution prevents single-agent collusion
- **AI Auditor** — Automatic detection of divergent or malicious outputs
- **Deterministic Rollback** — Bad consensus blocks are purged, not just ignored
- **Chain Validation** — Full recalculation of all hashes to verify zero tampering
- **Real-time WebSocket** — Live execution events broadcast to frontend
- **REST API** — Full CRUD for workflows, blocks, and audit reports

## Project Structure

```
├── backend/
│   ├── main.py                 # FastAPI application entry
│   ├── config.py               # Environment & AI provider configuration
│   ├── database.py             # SQLAlchemy MySQL connection
│   ├── models.py               # ORM models (Workflow, MerkleBlock, AuditReport)
│   ├── schemas.py              # Pydantic request/response schemas
│   ├── requirements.txt        # Python dependencies
│   ├── routers/
│   │   └── workflows.py        # API routes + WebSocket manager
│   └── services/
│       ├── auditor.py          # Byzantine fault auditor (Jaccard + AI semantic)
│       ├── consensus.py        # Consensus scoring engine
│       ├── executor.py         # Parallel dual-AI worker dispatcher
│       └── ai_providers.py     # DeepSeek / Qwen / Hunyuan clients
├── frontend/
│   ├── src/
│   │   ├── App.jsx             # React Router with sidebar navigation
│   │   ├── main.jsx            # Entry point
│   │   ├── index.css           # Dark glassmorphism theme
│   │   ├── stores/
│   │   │   └── appStore.js     # Zustand global state
│   │   ├── utils/
│   │   │   └── api.js          # API client (fetch + WebSocket)
│   │   └── components/
│   │       ├── Dashboard.jsx   # Stats, workflow list, consensus gauge
│   │       ├── Sidebar.jsx     # Navigation with mobile hamburger
│   │       ├── WorkflowView.jsx # Workflow detail (execute, rollback, validate)
│   │       ├── BlocksPage.jsx  # Global Merkle DAG block ledger
│   │       ├── AuditsPage.jsx  # Byzantine audit reports with filtering
│   │       ├── ScoreGauge.jsx  # SVG consensus ring gauge
│   │       └── ToastContainer.jsx # Notification toasts
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/dashboard` | Summary stats (agents, workflows, consensus) |
| `GET` | `/api/workflows` | List all workflows |
| `POST` | `/api/workflows` | Create new workflow |
| `GET` | `/api/workflows/:id` | Get workflow detail |
| `DELETE` | `/api/workflows/:id` | Delete workflow |
| `POST` | `/api/workflows/:id/execute` | Execute consensus pipeline |
| `GET` | `/api/workflows/:id/blocks` | Get Merkle blocks for workflow |
| `POST` | `/api/workflows/:id/rollback` | Rollback to specific block |
| `GET` | `/api/workflows/:id/validate` | Validate chain integrity |
| `GET` | `/api/blocks` | All Merkle blocks across workflows |
| `GET` | `/api/audits` | All Byzantine audit reports |
| `WS` | `/ws` | Real-time execution events |

## Getting Started

### Prerequisites

- **Python 3.10+**
- **Node.js 18+**
- **MySQL 8.0+**

### 1. Database Setup

```sql
CREATE DATABASE ADACSL CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Environment Configuration

Create `backend/.env`:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=ADACSL

DEEPSEEK_API_KEY=sk-your-deepseek-key
DEEPSEEK_API_KEY_2=sk-your-backup-deepseek-key
QWEN_API_KEY=sk-your-qwen-key
HUNYUAN_API_KEY=sk-your-hunyuan-key
```

### 3. Backend

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8001 --reload
```

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

### 5. Open

Navigate to `http://localhost:5173` and create your first workflow.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite 5, React Router, Zustand, Lucide Icons, Recharts |
| **Backend** | Python 3, FastAPI, Uvicorn, WebSockets, Pydantic |
| **Database** | MySQL 8, SQLAlchemy ORM |
| **AI** | DeepSeek, Qwen, Hunyuan (OpenAI-compatible API) |
| **Cryptography** | SHA-256 hashing, Merkle-DAG chain structure |

## Consensus Scoring

```
Consensus Score = (0.4 × Audit Score) + (0.6 × Structural Match)

Where:
  Audit Score    = AI semantic comparison of dual outputs
  Structural Match = Jaccard similarity of text outputs
  Threshold       = 0.80 (configurable)
```

- **≥ 0.80**: Block committed to Merkle-DAG
- **< 0.80**: Block rolled back (Byzantine fault or inconclusive)

## License

MIT
