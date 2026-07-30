import hashlib
import json
import time
from typing import Dict, Any


def calculate_block_hash(block_index: int, parent_hash: str, timestamp: float, diff: Dict[str, Any]) -> str:
    """Compute SHA-256 Merkle leaf hash for a state block."""
    payload = f"{block_index}{parent_hash}{timestamp}{json.dumps(diff, sort_keys=True)}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def calculate_merkle_root(hashes: list[str]) -> str:
    """Build Merkle tree root from leaf hashes."""
    if not hashes:
        return "0" * 64
    level = list(hashes)
    while len(level) > 1:
        next_level = []
        for i in range(0, len(level), 2):
            left = level[i]
            right = level[i + 1] if i + 1 < len(level) else left
            combined = hashlib.sha256((left + right).encode("utf-8")).hexdigest()
            next_level.append(combined)
        level = next_level
    return level[0]


def sign_diff(agent_id: str, diff: Dict[str, Any], secret: str = "adac-sl-signing-key") -> str:
    """Generate a cryptographic signature for a state diff."""
    payload = f"{agent_id}:{json.dumps(diff, sort_keys=True)}:{secret}:{time.time()}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def semantic_similarity(a: str, b: str) -> float:
    """Quick Jaccard-based token similarity for semantic distance estimation."""
    if a == b:
        return 1.0
    tokens_a = set(a.lower().split())
    tokens_b = set(b.lower().split())
    if not tokens_a and not tokens_b:
        return 1.0
    intersection = tokens_a & tokens_b
    union = tokens_a | tokens_b
    return len(intersection) / len(union) if union else 0.0


class MerkleDAG:
    """Manages the Merkle-DAG state ledger."""

    def __init__(self):
        self.blocks: list[dict] = []

    def add_block(self, block: dict) -> str:
        self.blocks.append(block)
        return block["current_hash"]

    def get_block(self, block_index: int) -> dict | None:
        for b in self.blocks:
            if b["block_index"] == block_index:
                return b
        return None

    def validate_chain(self) -> bool:
        for i in range(1, len(self.blocks)):
            prev = self.blocks[i - 1]
            curr = self.blocks[i]
            if curr["parent_hash"] != prev["current_hash"]:
                return False
            recalc = calculate_block_hash(
                curr["block_index"],
                curr["parent_hash"],
                curr["timestamp"],
                curr["state_diff"],
            )
            if recalc != curr["current_hash"]:
                return False
        return True

    def rollback_to(self, block_index: int) -> list[dict]:
        self.blocks = [b for b in self.blocks if b["block_index"] <= block_index]
        return self.blocks

    def get_root_hash(self) -> str:
        return calculate_merkle_root([b["current_hash"] for b in self.blocks])
