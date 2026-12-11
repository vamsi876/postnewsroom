---
title: MCP
description: Connect Cursor, Claude Desktop, or Grok to POST /mcp with one API key.
---

MCP is a single endpoint, `POST /mcp`, protocol `2025-03-26`, server name `postnewsroom`. It requires an API key. A session cookie is not accepted. The key needs the scope of each tool it calls.

## Client config

Cursor reads `.cursor/mcp.json`. Claude Desktop reads `claude_desktop_config.json`. Grok in Cursor uses the same server entry and Grok as the model. There is no separate Grok filename.

```json
{
  "mcpServers": {
    "postnewsroom": {
      "url": "http://127.0.0.1:4000/mcp",
      "headers": {
        "Authorization": "Bearer nr_..."
      }
    }
  }
}
```

## Tools

| Tool | Scope | What it does |
|---|---|---|
| `list_brands` | read | Brands in the key’s workspace. |
| `list_accounts` | read | Accounts and connection health. Optional `brandId`. |
| `list_posts` | read | Drafts and scheduled posts. Optional `brandId`. |
| `find_open_slot` | read | Next open slot. Requires `brandId`. |
| `create_draft` | draft | Creates a draft. Does not publish. Requires `brandId` and `body`. |
| `submit_for_approval` | draft | Queues the current hash. Requires `postId`. |
| `get_approval_status` | read | Reads the queue. Optional `status`. |
| `schedule_post` | schedule | Schedules a post that is not waiting on approval. Requires `postId` and `scheduledAt`. |
| `get_post_status` | read | Per-network status. Permalink only when that target is published. |
| `upload_media` | draft | Base64 file. `mime` must be `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `video/mp4`, or `text/plain`. |
| `list_inbox` | read | Inbox threads. Optional `brandId`. |
| `draft_reply` | reply | Saves a reply into the queue. |
| `get_analytics` | read | Last 30 days. Requires `brandId`. |
| `get_audit_log` | read | Audit log. `limit` defaults to 50 and caps at 100. |
| `run_agent` | read | Runs a built-in or custom agent. Requires `agent` and `brandId`. |

`schedule_post` still refuses a post whose approval hash is not settled. Create, submit, and approve remain three steps.
