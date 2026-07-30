import time
import hashlib
import json
from typing import Dict, Any, Tuple
from config import config
from services.hashing import calculate_block_hash


class ConsensusEngine:
    """LangGraph-style consensus evaluation with rollback capability."""

    def __init__(self):
        self.threshold = config.CONSENSUS_THRESHOLD

    def _extract_result(self, diff: Dict[str, Any]) -> str:
        """Extract the actual result content, stripping metadata fields."""
        if isinstance(diff.get("result"), str):
            return diff["result"].strip()
        # Remove meta fields before comparison
        clean = {k: v for k, v in diff.items() if k not in ("worker", "model", "status", "timestamp")}
        return json.dumps(clean, sort_keys=True)

    def evaluate(
        self,
        diff_alpha: Dict[str, Any],
        diff_beta: Dict[str, Any],
        audit_score: float,
    ) -> Tuple[bool, float, str]:
        """Evaluate consensus across dual-worker outputs."""
        # Compare extracted results only (not metadata like worker/model/timestamp)
        result_a = self._extract_result(diff_alpha)
        result_b = self._extract_result(diff_beta)

        # Structural match on result content
        structural_match = 1.0 if result_a == result_b else 0.0

        # Weighted consensus: 40% audit + 60% structural
        consensus_score = (audit_score * 0.4) + (structural_match * 0.6)

        if consensus_score >= self.threshold:
            return True, consensus_score, "Consensus achieved: outputs within threshold."
        else:
            return False, consensus_score, f"Consensus failed: score {consensus_score:.4f} below threshold {self.threshold}."

    def commit_block(
        self,
        block_index: int,
        parent_hash: str,
        accepted_diff: Dict[str, Any],
        agent_id: str,
        agent_model: str,
    ) -> Dict[str, Any]:
        """Create a committed Merkle block."""
        ts = time.time()
        current_hash = calculate_block_hash(block_index, parent_hash, ts, accepted_diff)
        return {
            "block_index": block_index,
            "parent_hash": parent_hash,
            "current_hash": current_hash,
            "timestamp": ts,
            "agent_id": agent_id,
            "agent_model": agent_model,
            "state_diff": accepted_diff,
            "signature": hashlib.sha256(
                f"{agent_id}:{current_hash}:adac-sign-key".encode()
            ).hexdigest(),
        }


consensus_engine = ConsensusEngine()
