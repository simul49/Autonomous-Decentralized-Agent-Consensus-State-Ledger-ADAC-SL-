from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from typing import Dict, Any
import uuid
import time

from database import get_db, init_db
from models import Workflow, MerkleBlock, ExecutionLog, ExecutionStatus
from schemas import WorkflowCreate, WorkflowExecute, WorkflowResponse, BlockResponse, RollbackRequest, DashboardSummary
from services.hashing import calculate_block_hash
from services.consensus import consensus_engine
from services.execution import ai_provider
from services.audit import byzantine_auditor

router = APIRouter(prefix="/api", tags=["workflows"])


@router.on_event("startup")
def startup():
    init_db()


# --- WebSocket Manager ---
class ConnectionManager:
    def __init__(self):
        self.active: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket):
        self.active.remove(ws)

    async def broadcast(self, data: dict):
        for ws in self.active:
            try:
                await ws.send_json(data)
            except Exception:
                pass


ws_manager = ConnectionManager()


@router.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws_manager.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)


# --- Dashboard ---
@router.get("/dashboard", response_model=DashboardSummary)
def get_dashboard(db: Session = Depends(get_db)):
    total_workflows = db.query(Workflow).count()
    total_blocks = db.query(MerkleBlock).count()
    active = db.query(Workflow).filter(Workflow.execution_status == ExecutionStatus.PROPOSING.value).count()
    faults = db.query(Workflow).filter(Workflow.execution_status == ExecutionStatus.ROLLED_BACK.value).count()

    scores = [w.consensus_score for w in db.query(Workflow).filter(Workflow.consensus_score > 0).all()]
    avg_score = sum(scores) / len(scores) if scores else 0.0

    recent_blocks = []
    blocks = db.query(MerkleBlock).order_by(MerkleBlock.created_at.desc()).limit(10).all()
    for b in blocks:
        recent_blocks.append(b.to_dict())

    from models import AuditReport
    recent_audits = []
    audits = db.query(AuditReport).order_by(AuditReport.created_at.desc()).limit(5).all()
    for a in audits:
        recent_audits.append(a.to_dict())

    return DashboardSummary(
        total_workflows=total_workflows,
        total_blocks=total_blocks,
        active_workflows=active,
        byzantine_faults=faults,
        avg_consensus_score=round(avg_score, 4),
        recent_blocks=recent_blocks,
        recent_audits=recent_audits,
    )


# --- Workflow CRUD ---
@router.get("/workflows")
def list_workflows(db: Session = Depends(get_db)):
    workflows = db.query(Workflow).order_by(Workflow.updated_at.desc()).all()
    return [w.to_dict() for w in workflows]


@router.post("/workflows", response_model=WorkflowResponse)
def create_workflow(payload: WorkflowCreate, db: Session = Depends(get_db)):
    wf = Workflow(
        workflow_id=f"wf-{uuid.uuid4().hex[:12]}",
        name=payload.name,
        description=payload.description,
        execution_status=ExecutionStatus.PROPOSING.value,
    )
    db.add(wf)
    db.commit()
    db.refresh(wf)

    # Create genesis block
    genesis_hash = calculate_block_hash(0, "0" * 64, time.time(), payload.initial_state)
    genesis = MerkleBlock(
        workflow_id_fk=wf.id,
        block_index=0,
        parent_hash="0" * 64,
        current_hash=genesis_hash,
        timestamp=time.time(),
        agent_id="genesis",
        state_diff=payload.initial_state,
        signature="genesis_block",
    )
    db.add(genesis)
    wf.active_branch_hash = genesis_hash
    wf.current_block_index = 0
    db.commit()
    db.refresh(wf)
    return wf.to_dict()


@router.get("/workflows/{workflow_id}", response_model=WorkflowResponse)
def get_workflow(workflow_id: str, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.workflow_id == workflow_id).first()
    if not wf:
        raise HTTPException(404, "Workflow not found")
    return wf.to_dict()


@router.delete("/workflows/{workflow_id}")
def delete_workflow(workflow_id: str, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.workflow_id == workflow_id).first()
    if not wf:
        raise HTTPException(404, "Workflow not found")
    db.delete(wf)
    db.commit()
    return {"ok": True}


# --- Execution ---
@router.post("/workflows/{workflow_id}/execute")
async def execute_workflow(workflow_id: str, payload: WorkflowExecute, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.workflow_id == workflow_id).first()
    if not wf:
        raise HTTPException(404, "Workflow not found")

    t_start = time.time()

    # --- NODE 1: State Ingestion & Hashing ---
    ingestion_log = ExecutionLog(
        workflow_id_fk=wf.id,
        node_name="agno_merkle_ingest",
        status="RUNNING",
        input_state={"task": payload.task},
    )
    db.add(ingestion_log)
    db.commit()

    parent_hash = wf.active_branch_hash or "0" * 64
    new_index = wf.current_block_index + 1
    ingestion_diff = {"task": payload.task, "context": payload.context, "phase": "ingestion"}

    ingestion_log.status = "SUCCESS"
    ingestion_log.duration_ms = (time.time() - t_start) * 1000
    ingestion_log.output_state = {"new_index": new_index}
    db.commit()

    await ws_manager.broadcast({
        "type": "execution",
        "workflow_id": workflow_id,
        "node": "ingestion",
        "status": "COMPLETED",
        "block_index": new_index,
    })

    # --- NODE 2: Dual-Worker Execution ---
    t_node = time.time()
    exec_log = ExecutionLog(
        workflow_id_fk=wf.id,
        node_name="autogen_dual_worker",
        status="RUNNING",
        input_state={"task": payload.task, "context": payload.context},
    )
    db.add(exec_log)
    db.commit()

    # Execute in parallel
    import asyncio
    alpha_result, beta_result = await asyncio.gather(
        ai_provider.dual_execute(payload.task, payload.context),
        ai_provider.dual_execute(payload.task, payload.context),
    )

    diff_alpha = {
        "worker": "alpha",
        "model": alpha_result.get("model", "deepseek-chat"),
        "result": alpha_result.get("result", ""),
        "status": alpha_result.get("status", ""),
        "timestamp": alpha_result.get("timestamp", 0),
    }
    diff_beta = {
        "worker": "beta",
        "model": beta_result.get("model", "qwen-max"),
        "result": beta_result.get("result", ""),
        "status": beta_result.get("status", ""),
        "timestamp": beta_result.get("timestamp", 0),
    }

    exec_log.status = "SUCCESS"
    exec_log.duration_ms = (time.time() - t_node) * 1000
    exec_log.output_state = {"diff_alpha": diff_alpha, "diff_beta": diff_beta}
    db.commit()

    await ws_manager.broadcast({
        "type": "execution",
        "workflow_id": workflow_id,
        "node": "dual_worker",
        "status": "COMPLETED",
    })

    # --- NODE 3: Byzantine Audit ---
    t_node = time.time()
    audit_log = ExecutionLog(
        workflow_id_fk=wf.id,
        node_name="crewai_byzantine_audit",
        status="RUNNING",
        input_state={"diff_alpha": diff_alpha, "diff_beta": diff_beta},
    )
    db.add(audit_log)
    db.commit()

    audit_result = await byzantine_auditor.audit(diff_alpha, diff_beta)

    from models import AuditReport
    audit_report = AuditReport(
        workflow_id_fk=wf.id,
        block_index=new_index,
        auditor_role="Byzantine Fault Inspector",
        auditor_model=audit_result.get("auditor_model", "hunyuan-pro"),
        diff_alpha=diff_alpha,
        diff_beta=diff_beta,
        semantic_distance=audit_result["semantic_distance"],
        verdict=audit_result["verdict"],
        reasoning=audit_result["reasoning"],
    )
    db.add(audit_report)

    audit_log.status = "SUCCESS"
    audit_log.duration_ms = (time.time() - t_node) * 1000
    audit_log.output_state = {"verdict": audit_result["verdict"], "distance": audit_result["semantic_distance"]}
    db.commit()

    await ws_manager.broadcast({
        "type": "execution",
        "workflow_id": workflow_id,
        "node": "audit",
        "status": "COMPLETED",
        "verdict": audit_result["verdict"],
    })

    # --- NODE 4: Consensus & Commit ---
    t_node = time.time()
    control_log = ExecutionLog(
        workflow_id_fk=wf.id,
        node_name="langgraph_consensus_controller",
        status="RUNNING",
        input_state={"audit_result": audit_result},
    )
    db.add(control_log)
    db.commit()

    passed, consensus_score, reason = consensus_engine.evaluate(
        diff_alpha, diff_beta, 1.0 - audit_result["semantic_distance"]
    )

    if passed:
        block_data = consensus_engine.commit_block(
            new_index, parent_hash, diff_alpha, "consensus_committed", "deepseek-r1"
        )
        block = MerkleBlock(
            workflow_id_fk=wf.id,
            block_index=block_data["block_index"],
            parent_hash=block_data["parent_hash"],
            current_hash=block_data["current_hash"],
            timestamp=block_data["timestamp"],
            agent_id=block_data["agent_id"],
            agent_model=block_data["agent_model"],
            state_diff=block_data["state_diff"],
            signature=block_data["signature"],
        )
        db.add(block)
        wf.current_block_index = new_index
        wf.active_branch_hash = block_data["current_hash"]
        wf.execution_status = ExecutionStatus.COMMITTED.value
        wf.consensus_score = consensus_score

        control_log.output_state = {"verdict": "COMMITTED", "block_hash": block_data["current_hash"]}
    else:
        wf.execution_status = ExecutionStatus.ROLLED_BACK.value
        wf.error_context = reason
        wf.consensus_score = consensus_score
        control_log.output_state = {"verdict": "ROLLED_BACK", "reason": reason}

    control_log.status = "SUCCESS"
    control_log.duration_ms = (time.time() - t_node) * 1000
    db.commit()
    db.refresh(wf)

    await ws_manager.broadcast({
        "type": "execution",
        "workflow_id": workflow_id,
        "node": "consensus",
        "status": wf.execution_status,
        "score": round(consensus_score, 4),
    })

    total_ms = (time.time() - t_start) * 1000
    return {
        "workflow_id": workflow_id,
        "execution_status": wf.execution_status,
        "consensus_score": round(consensus_score, 4),
        "block_index": new_index,
        "audit_verdict": audit_result["verdict"],
        "semantic_distance": audit_result["semantic_distance"],
        "total_duration_ms": round(total_ms, 2),
    }


# --- Blocks ---
@router.get("/blocks")
def get_all_blocks(limit: int = 50, db: Session = Depends(get_db)):
    blocks = db.query(MerkleBlock).order_by(MerkleBlock.created_at.desc()).limit(limit).all()
    result = []
    for b in blocks:
        d = b.to_dict()
        d["workflow_name"] = b.workflow.name if b.workflow else "unknown"
        d["workflow_id"] = b.workflow.workflow_id if b.workflow else ""
        result.append(d)
    return result


@router.get("/workflows/{workflow_id}/blocks")
def get_blocks(workflow_id: str, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.workflow_id == workflow_id).first()
    if not wf:
        raise HTTPException(404, "Workflow not found")
    blocks = db.query(MerkleBlock).filter(
        MerkleBlock.workflow_id_fk == wf.id
    ).order_by(MerkleBlock.block_index.asc()).all()
    return [b.to_dict() for b in blocks]


# --- Audits ---
@router.get("/audits")
def get_all_audits(limit: int = 50, db: Session = Depends(get_db)):
    from models import AuditReport
    audits = db.query(AuditReport).order_by(AuditReport.created_at.desc()).limit(limit).all()
    result = []
    for a in audits:
        d = a.to_dict()
        d["workflow_name"] = a.workflow.name if a.workflow else "unknown"
        d["workflow_id"] = a.workflow.workflow_id if a.workflow else ""
        result.append(d)
    return result


# --- Rollback ---
@router.post("/workflows/{workflow_id}/rollback")
def rollback_workflow(workflow_id: str, payload: RollbackRequest, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.workflow_id == workflow_id).first()
    if not wf:
        raise HTTPException(404, "Workflow not found")
    if payload.target_block_index < 0 or payload.target_block_index > wf.current_block_index:
        raise HTTPException(400, "Invalid target block index")

    # Delete blocks after target
    db.query(MerkleBlock).filter(
        MerkleBlock.workflow_id_fk == wf.id,
        MerkleBlock.block_index > payload.target_block_index,
    ).delete()

    target_block = db.query(MerkleBlock).filter(
        MerkleBlock.workflow_id_fk == wf.id,
        MerkleBlock.block_index == payload.target_block_index,
    ).first()

    wf.current_block_index = payload.target_block_index
    wf.active_branch_hash = target_block.current_hash if target_block else "0" * 64
    wf.execution_status = ExecutionStatus.ROLLED_BACK.value
    wf.error_context = f"Rolled back to block {payload.target_block_index}"
    db.commit()
    db.refresh(wf)

    return {"ok": True, "workflow": wf.to_dict()}


# --- Global Blocks & Audits ---
@router.get("/blocks")
def list_all_blocks(limit: int = 50, db: Session = Depends(get_db)):
    blocks = db.query(MerkleBlock).order_by(MerkleBlock.created_at.desc()).limit(limit).all()
    return [b.to_dict() for b in blocks]


@router.get("/audits")
def list_all_audits(limit: int = 50, db: Session = Depends(get_db)):
    from models import AuditReport
    audits = db.query(AuditReport).order_by(AuditReport.created_at.desc()).limit(limit).all()
    return [a.to_dict() for a in audits]


# --- Chain Validation ---
@router.get("/workflows/{workflow_id}/validate")
def validate_chain(workflow_id: str, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.workflow_id == workflow_id).first()
    if not wf:
        raise HTTPException(404, "Workflow not found")
    blocks = db.query(MerkleBlock).filter(
        MerkleBlock.workflow_id_fk == wf.id
    ).order_by(MerkleBlock.block_index.asc()).all()

    valid = True
    tampered = []
    for i in range(1, len(blocks)):
        prev = blocks[i - 1]
        curr = blocks[i]
        if curr.parent_hash != prev.current_hash:
            valid = False
            tampered.append(curr.block_index)
        recalc = calculate_block_hash(curr.block_index, curr.parent_hash, curr.timestamp, curr.state_diff)
        if recalc != curr.current_hash:
            valid = False
            tampered.append(curr.block_index)

    return {
        "valid": valid,
        "block_count": len(blocks),
        "tampered_blocks": tampered,
        "root_hash": blocks[-1].current_hash if blocks else "0" * 64,
    }
