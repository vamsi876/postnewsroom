# MCP

PostNewsroom exposes a stateless MCP endpoint at `POST /mcp` on the API. Authenticate with an API key:

```json
{
  "mcpServers": {
    "postnewsroom": {
      "url": "http://localhost:4000/mcp",
      "headers": { "Authorization": "Bearer nr_your_key" }
    }
  }
}
```

If your client only speaks stdio, point it at the CLI’s HTTP calls or run a small bridge that forwards to that URL. The server name in `initialize` is `postnewsroom`.

Tools, each gated by a scope:

| Tool | Scope |
|---|---|
| list_brands, list_accounts, list_posts, find_open_slot, get_approval_status, get_post_status, get_analytics, get_audit_log, list_inbox | read |
| create_draft, submit_for_approval, upload_media | draft |
| schedule_post | schedule |
| draft_reply | reply |
| run_agent | read, and the agent still cannot exceed the key’s scopes |

`upload_media` takes `filename`, `mime`, and `data_base64`. Files do not have to live in a third-party drive.

`get_post_status` returns a permalink only when the target is verified live. A missing link is not a success.

Mint keys in Masthead. A key with only `draft` can file copy and cannot schedule it.
