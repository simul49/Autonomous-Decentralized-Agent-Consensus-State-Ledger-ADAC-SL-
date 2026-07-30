# ADAC-SL: Autonomous Decentralized Agent Consensus & State Ledger

**Cryptographically verifiable consensus engine with Merkle-DAG state ledger for autonomous multi-agent networks.**

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-009688.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg)](https://react.dev)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## Architecture

```
                              ┌─────────────────────────────────┐
                              │          AI Providers           │
                              │  ┌──────────┐  ┌────────────┐  │
                              │  │ DeepSeek │  │   Qwen     │  │
                              │  │  (Alpha) │  │  (Beta)    │  │
                              │  └────┬─────┘  └─────┬──────┘  │
                              │       └──────┬───────┘         │
                              │              │                 │
                              │     ┌────────▼────────┐        │
                              │     │    Hunyuan       │        │
                              │     │   (Auditor)      │        │
                              │     └────────┬─────────┘        │
                              └──────────────┼──────────────────┘
                                             │
                  ┌──────────────────────────┼──────────────────────────┐
                  │                          │                          │
        ┌─────────▼──────────┐    ┌──────────▼─────────┐    ┌──────────▼─────────┐
        │     Frontend       │◀──▶│   FastAPI Backend   │◀──▶│       MySQL         │
        │    React 18        │ WS │      :8001          │    │     ADACSL :3306    │
        │    Vite 5 :5173    │    │                     │    │                     │
        │  ┌──────────────┐  │    │  ┌───────────────┐  │    │  ┌───────────────┐  │
        │  │  Dashboard   │  │    │  │  /api/block   │  │    │  │  workflows    │  │
        │  │  Merkle DAG   │  │    │  │  /api/audit   │  │    │  │  merkle_block │  │
        │  │  Audit Report │  │    │  │  /api/workflow│  │    │  │  audit_report │  │
        │  └──────────────┘  │    │  └───────────────┘  │    │  └───────────────┘  │
        └────────────────────┘    └──────────────────────┘    └────────────────────┘
```

---

## How It Works

### Consensus Pipeline — 4-Stage Execution Flow

```
  User Task
     │
     ▼
╔══════════════════════════════════════════╗
║           STAGE 1: INGESTION             ║
║  • Capture task input                    ║
║  • SHA-256 hash current state            ║
║  • Link to parent block (prev_hash)      ║
╚════════════════╤═════════════════════════╝
                 │
                 ▼
╔══════════════════════════════════════════╗
║        STAGE 2: DUAL EXECUTION           ║
║                                          ║
║   ┌──────────────┐   ┌──────────────┐    ║
║   │  Worker α     │   │  Worker β    │    ║
║   │  DeepSeek     │   │  Qwen        │    ║
║   │  (primary)    │   │  (secondary) │    ║
║   └──────┬───────┘   └──────┬───────┘    ║
║          │                  │            ║
║          ▼                  ▼            ║
║      Output A           Output B         ║
╚════════════════╤═════════════════════════╝
                 │
        ┌────────┴────────┐
        ▼                 ▼
╔══════════════════════════════════════════╗
║       STAGE 3: BYZANTINE AUDIT           ║
║                                          ║
║   ┌───────────────────────────────────┐  ║
║   │  Hunyuan Auditor compares:        │  ║
║   │  • Jaccard Similarity (text)      │  ║
║   │  • Semantic Distance (meaning)    │  ║
║   │     ↓                             │  ║
║   │  Verdict: PASSED / FAULT / INC    │  ║
║   └───────────────────────────────────┘  ║
╚════════════════╤═════════════════════════╝
                 │
                 ▼
╔══════════════════════════════════════════╗
║      STAGE 4: CONSENSUS & COMMIT         ║
║                                          ║
║   Score = 0.4×(Audit) + 0.6×(Structure)  ║
║                                          ║
║        ┌─────────── Threshold ───────┐   ║
║        │                            │   ║
║     ≥ 0.80                      < 0.80  ║
║        │                            │   ║
║        ▼                            ▼   ║
║   ✅ COMMIT                     ❌ ROLL  ║
║   Block written               Block     ║
║   to Merkle-DAG               purged     ║
╚══════════════════════════════════════════╝
```

### Merkle-DAG Chain Structure

```
     Block #0                   Block #1                   Block #2
  ┌──────────────┐          ┌──────────────┐          ┌──────────────┐
  │ prev: null   │◀─────────│ prev: H0     │◀─────────│ prev: H1     │
  │ index: 0     │          │ index: 1     │          │ index: 2     │
  │ state: {...} │          │ state: {...} │          │ state: {...} │
  │ meta: {...}  │          │ meta: {...}  │          │ meta: {...}  │
  └──────┬───────┘          └──────┬───────┘          └──────┬───────┘
         │                         │                         │
    SHA-256                   SHA-256                   SHA-256
         │                         │                         │
         ▼                         ▼                         ▼
  ┌──────────────┐          ┌──────────────┐          ┌──────────────┐
  │ H0 = hash()  │          │ H1 = hash()  │          │ H2 = hash()  │
  └──────────────┘          └──────────────┘          └──────────────┘
         │                         │                         │
         └─────────────────────────┼─────────────────────────┘
                                   │
                        Chain Integrity = H0 → H1 → H2 verified
                        Tamper-Proof: alter any block ⇒ chain breaks
```

### Key Features

| Icon | Feature | Description |
|:----:|---------|-------------|
| 🔗 | **Merkle-DAG Ledger** | SHA-256 chained blocks — modify any block and the entire chain becomes invalid |
| ⚔️ | **Byzantine Fault Tolerance** | Dual independent AI execution prevents single-agent manipulation |
| 🔍 | **AI Auditor** | Third model compares outputs via Jaccard + semantic analysis |
| ↩️ | **Deterministic Rollback** | Failed consensus blocks are purged, not hidden |
| ✓ | **Chain Validation** | Full hash recalculation verifies zero tampering at any point |
| 📡 | **Real-time WebSocket** | Live execution events streamed to frontend |
| 🌐 | **REST API** | Full CRUD for workflows, blocks, and audit reports |

---

## Project Structure

```
.
├── backend/
│   ├── main.py                     # FastAPI entry point
│   ├── config.py                   # Env & AI provider config
│   ├── database.py                 # SQLAlchemy MySQL session
│   ├── models.py                   # ORM: Workflow, MerkleBlock, AuditReport
│   ├── schemas.py                  # Pydantic request/response schemas
│   ├── requirements.txt            # Python dependencies
│   ├── routers/
│   │   └── workflows.py            # REST routes + WebSocket manager
│   └── services/
│       ├── execution.py            # Parallel dual-AI dispatcher
│       ├── audit.py                # Byzantine fault auditor
│       ├── consensus.py            # Score engine (40/60 formula)
│       └── hashing.py              # SHA-256 Merkle hash builder
│
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx                # React entry
│       ├── App.jsx                 # Router + layout
│       ├── index.css               # Dark glassmorphism theme
│       ├── stores/
│       │   └── appStore.js         # Zustand state
│       ├── utils/
│       │   └── api.js              # Fetch + WebSocket client
│       └── components/
│           ├── Dashboard.jsx       # Stats, workflows, quick actions
│           ├── Sidebar.jsx         # Responsive nav + mobile hamburger
│           ├── WorkflowView.jsx    # Execute, rollback, validate chain
│           ├── BlocksPage.jsx      # Global Merkle DAG block explorer
│           ├── AuditsPage.jsx      # Byzantine reports + verdict filter
│           ├── ScoreGauge.jsx      # SVG consensus ring gauge
│           └── ToastContainer.jsx  # Real-time notifications
│
└── README.md
```

---

## API Endpoints

```
     ┌─────────────────────────────────────────────────────────┐
     │                     REST API (:8001)                     │
     ├──────────┬──────────────────────┬───────────────────────┤
     │ Method   │ Endpoint             │ Description           │
     ├──────────┼──────────────────────┼───────────────────────┤
     │   GET    │ /api/dashboard       │ Aggregate stats       │
     │   GET    │ /api/workflows       │ List all workflows    │
     │  POST    │ /api/workflows       │ Create workflow       │
     │   GET    │ /api/workflows/:id   │ Workflow detail       │
     │ DELETE   │ /api/workflows/:id   │ Delete workflow       │
     │  POST    │ /api/workflows/:id/  │ Execute pipeline      │
     │          │      execute         │                       │
     │   GET    │ /api/workflows/:id/  │ Workflow blocks       │
     │          │      blocks          │                       │
     │  POST    │ /api/workflows/:id/  │ Deterministic undo    │
     │          │      rollback        │                       │
     │   GET    │ /api/workflows/:id/  │ Verify chain hashes   │
     │          │      validate        │                       │
     │   GET    │ /api/blocks          │ All blocks (global)   │
     │   GET    │ /api/audits          │ All audit reports     │
     │   WS     │ /ws                  │ Live execution events │
     └──────────┴──────────────────────┴───────────────────────┘
```

---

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

```
http://localhost:5173
```

Create a workflow, execute tasks, and watch the consensus pipeline in action.

---

## Consensus Scoring

```
                    ┌──────────────────────────────────────┐
                    │          CONSENSUS FORMULA            │
                    │                                      │
                    │  Score = 0.4 × AI_Audit_Rating       │
                    │        + 0.6 × Jaccard_Overlap       │
                    │                                      │
                    │  ════════════════════════════════════ │
                    │                                      │
                    │      0.0 ──────────────── 1.0        │
                    │                ▲                     │
                    │         Threshold = 0.80             │
                    │                                      │
                    │   ┌─────────┐         ┌─────────┐    │
                    │   │ ≥ 0.80  │         │ < 0.80  │    │
                    │   │ COMMIT  │         │ ROLLBACK│    │
                    │   │   ✅    │         │   ❌    │    │
                    │   └─────────┘         └─────────┘    │
                    └──────────────────────────────────────┘
```

| Component | Weight | Meaning |
|-----------|:------:|---------|
| AI Audit Score | 40% | Hunyuan compares output semantics |
| Structural Match | 60% | Jaccard text similarity of outputs |
| **Threshold** | **0.80** | Cross = commit. Fall short = rollback |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite 5, React Router, Zustand, Lucide Icons, Recharts |
| **Backend** | Python 3, FastAPI, Uvicorn, WebSockets, Pydantic |
| **Database** | MySQL 8, SQLAlchemy ORM |
| **AI** | DeepSeek, Qwen, Hunyuan (OpenAI-compatible API) |
| **Crypto** | SHA-256 hashing, Merkle-DAG chain |

---

## License

MIT
