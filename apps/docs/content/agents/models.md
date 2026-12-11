---
title: Bring your own model
description: How to point the desk at OpenAI, Anthropic, xAI, or a local Ollama. The desk button does not collect a key.
---

With no model configured, agents use the built-in demo model and make no outbound call. `PUT /v1/llm` from an owner or admin session sets the provider. The desk button **Use this model** sends only `{ "provider": "…" }`. It does not collect an API key. Set `apiKey`, `model`, and `baseUrl` with the same PUT if you need them.

| Provider | Default model | Default base URL |
|---|---|---|
| `demo` | Built in | None |
| `openai` | `gpt-4o-mini` | `https://api.openai.com/v1` |
| `anthropic` | `claude-3-5-haiku-latest` | Anthropic’s API |
| `xai` | `grok-3` | `https://api.x.ai/v1` |
| `ollama` | `llama3.1` | `http://127.0.0.1:11434/v1` |

Loopback model URLs are allowed. Any other private address needs `ALLOW_PRIVATE_LLM=true`.

The `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_MODEL`, and `LLM_API_KEY` lines in `.env.example` are comments. The process does not read them. Configure the model with `PUT /v1/llm`.

`GET /v1/llm` returns the provider and model name. It does not return the key.
