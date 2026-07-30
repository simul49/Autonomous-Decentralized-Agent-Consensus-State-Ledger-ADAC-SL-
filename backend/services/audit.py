import json
import hashlib
from typing import Dict, Any, Tuple
from services.hashing import semantic_similarity
from services.execution import ai_provider
from config import config


class ByzantineAuditor:
    """Byzantine Fault detection via semantic divergence auditing."""

    def __init__(self):
        self.delta_threshold = config.BYZANTINE_DELTA_THRESHOLD

    def _extract_text(self, diff: Dict[str, Any]) -> str:
        if isinstance(diff.get("result"), str):
            return diff["result"]
        return json.dumps(diff, sort_keys=True)

    async def audit(
        self, diff_alpha: Dict[str, Any], diff_beta: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Audit dual-worker outputs for Byzantine faults."""
        text_alpha = self._extract_text(diff_alpha)
        text_beta = self._extract_text(diff_beta)

        # Local similarity check
        local_similarity = semantic_similarity(text_alpha, text_beta)

        # AI-powered deep semantic audit
        ai_audit_result = await self._ai_semantic_audit(diff_alpha, diff_beta)

        # Combine local + AI scores
        audit_score = (local_similarity * 0.5) + (ai_audit_result.get("score", 0.5) * 0.5)
        semantic_distance = 1.0 - audit_score

        is_byzantine = semantic_distance > self.delta_threshold

        return {
            "semantic_distance": round(semantic_distance, 6),
            "local_similarity": round(local_similarity, 4),
            "ai_similarity": round(ai_audit_result.get("score", 0.5), 4),
            "verdict": "BYZANTINE_FAULT" if is_byzantine else "PASSED",
            "reasoning": ai_audit_result.get("reasoning", "Structural comparison completed."),
            "auditor_model": ai_audit_result.get("model", "local"),
            "auditor_provider": ai_audit_result.get("provider", "local"),
        }

    async def _ai_semantic_audit(self, diff_alpha: Dict[str, Any], diff_beta: Dict[str, Any]) -> Dict[str, Any]:
        """Use AI to perform semantic-level audit of dual outputs."""
        prompt = (
            f"Compare these two agent execution outputs for semantic equivalence:\n\n"
            f"Output Alpha: {json.dumps(diff_alpha, indent=2)}\n"
            f"Output Beta: {json.dumps(diff_beta, indent=2)}\n\n"
            f"Return a JSON object with:\n"
            f'- "score": a float from 0.0 (completely different) to 1.0 (identical meaning),\n'
            f'- "reasoning": brief explanation of differences or confirmation of equivalence.'
        )
        system_msg = (
            "You are a Byzantine Fault Inspector agent in a decentralized consensus network. "
            "Detect semantic drift between parallel execution outputs. Be precise and objective."
        )
        try:
            result = await ai_provider.complete(prompt, system_msg)
            content = result.get("content", "{}")
            # Try to parse JSON from response
            start = content.find("{")
            end = content.rfind("}") + 1
            if start >= 0 and end > start:
                parsed = json.loads(content[start:end])
                parsed["model"] = result.get("model", "")
                parsed["provider"] = result.get("provider", "")
                return parsed
            return {"score": 0.5, "reasoning": "Could not parse AI response."}
        except Exception:
            return {"score": 0.5, "reasoning": "AI audit failed, defaulting to neutral."}


byzantine_auditor = ByzantineAuditor()
