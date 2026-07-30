"""ADAC-SL: Autonomous Decentralized Agent Consensus & State Ledger"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from routers.workflows import router as workflows_router, ws_manager
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

app = FastAPI(
    title="ADAC-SL Consensus Engine",
    description="Cryptographically verifiable consensus engine and Merkle-DAG state ledger for autonomous multi-agent networks.",
    version="1.0.0",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(workflows_router)


@app.get("/api/health")
def health():
    return {
        "status": "OK",
        "service": "ADAC-SL Consensus Engine",
        "version": "1.0.0",
        "features": [
            "Merkle-DAG State Ledger",
            "Dual-Execution Sandbox Verification",
            "Byzantine Semantic Fault Tolerance",
            "Multi-Provider AI Fallback (DeepSeek → Qwen → Hunyuan)",
            "Deterministic Single-Node Rollback",
        ],
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
