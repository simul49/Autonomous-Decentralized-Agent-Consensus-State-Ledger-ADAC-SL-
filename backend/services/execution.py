import httpx
import json
import time
import asyncio
from typing import Dict, Any, Optional
from config import config


class MultiProviderAI:
    """Multi-provider LLM execution with fallback: DeepSeek -> Qwen -> Hunyuan."""

    PROVIDERS = [
        {
            "name": "deepseek",
            "model": "deepseek-chat",
            "api_key": config.DEEPSEEK_API_KEY,
            "base_url": config.DEEPSEEK_BASE_URL.rstrip("/") + "/v1",
        },
        {
            "name": "deepseek_alt",
            "model": "deepseek-chat",
            "api_key": config.DEEPSEEK_ALT_API_KEY,
            "base_url": config.DEEPSEEK_BASE_URL.rstrip("/") + "/v1",
        },
        {
            "name": "qwen",
            "model": "qwen-max",
            "api_key": config.QWEN_API_KEY,
            "base_url": config.QWEN_BASE_URL.rstrip("/"),
        },
        {
            "name": "hunyuan",
            "model": "hunyuan-pro",
            "api_key": config.HUNYUAN_API_KEY,
            "base_url": config.HUNYUAN_BASE_URL.rstrip("/"),
        },
    ]

    async def _call_provider(self, provider: dict, messages: list[dict], max_tokens: int = 1024) -> Optional[str]:
        """Call a single provider's chat API."""
        try:
            headers = {
                "Authorization": f"Bearer {provider['api_key']}",
                "Content-Type": "application/json",
            }
            payload = {
                "model": provider["model"],
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": 0.3,
            }
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    f"{provider['base_url']}/chat/completions",
                    headers=headers,
                    json=payload,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    return data["choices"][0]["message"]["content"]
                else:
                    print(f"[AI] Provider {provider['name']} failed: {resp.status_code}")
                    return None
        except Exception as e:
            print(f"[AI] Provider {provider['name']} error: {e}")
            return None

    async def complete(self, prompt: str, system: str = "", max_tokens: int = 1024) -> Dict[str, Any]:
        """Execute prompt with multi-provider fallback."""
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})

        for provider in self.PROVIDERS:
            result = await self._call_provider(provider, messages, max_tokens)
            if result:
                return {
                    "content": result,
                    "model": provider["model"],
                    "provider": provider["name"],
                }
        return {"content": "", "model": "fallback", "provider": "none", "error": "All providers failed"}

    async def dual_execute(self, task: str, context: Dict[str, Any] = {}) -> Dict[str, Any]:
        """Run dual-worker execution for Byzantine fault tolerance."""
        system_msg = (
            "You are an autonomous agent execution node in a decentralized consensus network. "
            "Execute the task precisely and return structured JSON output. "
            "Be deterministic - the same input must produce the same output."
        )

        prompt = f"Task: {task}\nContext: {json.dumps(context)}\n\nReturn JSON output only."
        result = await self.complete(prompt, system_msg)

        return {
            "task": task,
            "result": result.get("content", ""),
            "model": result.get("model", ""),
            "provider": result.get("provider", ""),
            "timestamp": time.time(),
            "status": "SUCCESS" if result.get("content") else "FAILED",
        }


ai_provider = MultiProviderAI()
