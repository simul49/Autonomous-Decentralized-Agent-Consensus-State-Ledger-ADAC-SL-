from pydantic import BaseModel, Field
from typing import Dict, Any, Optional, List
from datetime import datetime


class WorkflowCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str = ""
    initial_state: Dict[str, Any] = {}


class WorkflowExecute(BaseModel):
    task: str = Field(..., description="Task description for agent execution")
    context: Dict[str, Any] = {}


class BlockResponse(BaseModel):
    id: int
    block_index: int
    parent_hash: str
    current_hash: str
    timestamp: float
    agent_id: str
    agent_model: str
    state_diff: Dict[str, Any]
    signature: str
    created_at: Optional[str]


class WorkflowResponse(BaseModel):
    id: int
    workflow_id: str
    name: str
    description: str
    current_block_index: int
    active_branch_hash: str
    execution_status: str
    consensus_score: float
    error_context: Optional[str]
    block_count: int
    created_at: Optional[str]
    updated_at: Optional[str]


class AuditReportResponse(BaseModel):
    id: int
    block_index: int
    auditor_role: str
    auditor_model: str
    diff_alpha: Dict[str, Any]
    diff_beta: Dict[str, Any]
    semantic_distance: float
    verdict: str
    reasoning: str
    created_at: Optional[str]


class ExecutionLogResponse(BaseModel):
    id: int
    node_name: str
    status: str
    duration_ms: float
    input_state: Dict[str, Any]
    output_state: Dict[str, Any]
    error_message: Optional[str]
    created_at: Optional[str]


class DashboardSummary(BaseModel):
    total_workflows: int
    total_blocks: int
    active_workflows: int
    byzantine_faults: int
    avg_consensus_score: float
    recent_blocks: List[Dict[str, Any]]
    recent_audits: List[Dict[str, Any]]


class RollbackRequest(BaseModel):
    target_block_index: int
