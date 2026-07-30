from sqlalchemy import Column, Integer, String, Float, Text, DateTime, JSON, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from database import Base
import enum


class ExecutionStatus(str, enum.Enum):
    PROPOSING = "PROPOSING"
    VOTING = "VOTING"
    COMMITTED = "COMMITTED"
    ROLLED_BACK = "ROLLED_BACK"
    FAILED = "FAILED"


class AuditVerdict(str, enum.Enum):
    PASSED = "PASSED"
    BYZANTINE_FAULT = "BYZANTINE_FAULT"
    INCONCLUSIVE = "INCONCLUSIVE"


class Workflow(Base):
    __tablename__ = "workflows"

    id = Column(Integer, primary_key=True, autoincrement=True)
    workflow_id = Column(String(128), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, default="")
    current_block_index = Column(Integer, default=0)
    active_branch_hash = Column(String(64), default="")
    execution_status = Column(String(32), default=ExecutionStatus.PROPOSING.value)
    consensus_score = Column(Float, default=0.0)
    error_context = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    blocks = relationship("MerkleBlock", back_populates="workflow", order_by="MerkleBlock.block_index", cascade="all, delete-orphan")
    audit_reports = relationship("AuditReport", back_populates="workflow", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "workflow_id": self.workflow_id,
            "name": self.name,
            "description": self.description,
            "current_block_index": self.current_block_index,
            "active_branch_hash": self.active_branch_hash,
            "execution_status": self.execution_status,
            "consensus_score": round(self.consensus_score, 4),
            "error_context": self.error_context,
            "block_count": len(self.blocks) if self.blocks else 0,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class MerkleBlock(Base):
    __tablename__ = "merkle_blocks"

    id = Column(Integer, primary_key=True, autoincrement=True)
    workflow_id_fk = Column(Integer, ForeignKey("workflows.id", ondelete="CASCADE"), nullable=False)
    block_index = Column(Integer, nullable=False)
    parent_hash = Column(String(64), nullable=False)
    current_hash = Column(String(64), nullable=False, index=True)
    timestamp = Column(Float, nullable=False)
    agent_id = Column(String(128), nullable=False)
    agent_model = Column(String(64), default="")
    state_diff = Column(JSON, default=dict)
    signature = Column(String(256), default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    workflow = relationship("Workflow", back_populates="blocks")

    def to_dict(self):
        return {
            "id": self.id,
            "block_index": self.block_index,
            "parent_hash": self.parent_hash,
            "current_hash": self.current_hash,
            "timestamp": self.timestamp,
            "agent_id": self.agent_id,
            "agent_model": self.agent_model,
            "state_diff": self.state_diff,
            "signature": self.signature,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AuditReport(Base):
    __tablename__ = "audit_reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    workflow_id_fk = Column(Integer, ForeignKey("workflows.id", ondelete="CASCADE"), nullable=False)
    block_index = Column(Integer, nullable=False)
    auditor_role = Column(String(128), nullable=False)
    auditor_model = Column(String(64), default="")
    diff_alpha = Column(JSON, default=dict)
    diff_beta = Column(JSON, default=dict)
    semantic_distance = Column(Float, default=0.0)
    verdict = Column(String(32), default=AuditVerdict.PASSED.value)
    reasoning = Column(Text, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    workflow = relationship("Workflow", back_populates="audit_reports")

    def to_dict(self):
        return {
            "id": self.id,
            "block_index": self.block_index,
            "auditor_role": self.auditor_role,
            "auditor_model": self.auditor_model,
            "diff_alpha": self.diff_alpha,
            "diff_beta": self.diff_beta,
            "semantic_distance": round(self.semantic_distance, 6),
            "verdict": self.verdict,
            "reasoning": self.reasoning,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ExecutionLog(Base):
    __tablename__ = "execution_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    workflow_id_fk = Column(Integer, ForeignKey("workflows.id", ondelete="CASCADE"), nullable=False)
    node_name = Column(String(128), nullable=False)
    status = Column(String(32), nullable=False)
    duration_ms = Column(Float, default=0.0)
    input_state = Column(JSON, default=dict)
    output_state = Column(JSON, default=dict)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id": self.id,
            "node_name": self.node_name,
            "status": self.status,
            "duration_ms": self.duration_ms,
            "input_state": self.input_state,
            "output_state": self.output_state,
            "error_message": self.error_message,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
