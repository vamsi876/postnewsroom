# The desk

You are the editor-in-chief. Agents file work. They do not outrank an approval.

| Desk | What it does | Default |
|---|---|---|
| Editor | Turns a goal into a plan and asks the planner to draft the week | Stops in the queue |
| Planner | Fills open slots from pillars and goals | Queue |
| Writer | One cut per network, scored against the saved voice | Queue |
| Copy desk | Learns from posts you shipped and from edits you make | Runs, does not publish |
| Inbox | Drafts replies. Complaints stay in the queue even on autonomous | Queue |
| Insights | Explains the numbers it was given | Suggestion |
| Trend scout | Ideas from your pillars, labeled as not a live feed | Always queued |
| Slot | Sends due, approved posts and reports what has no public link | Autonomous, needs publish scope |
| Wire | Checks tokens and warns every admin | Autonomous |
| Competitor watch | Refuses to invent competitor data | Stub |

Autonomy is `suggest`, `approve_to_publish`, or `autonomous`, capped by the agent and by the caller’s scopes. Trend scout’s ceiling is `approve_to_publish`.

Custom agents are a system prompt, a tool list, scopes, and an optional cron. The same policy wraps them.

The demo model is on by default. In Masthead, switch the provider to `openai`, `anthropic`, `xai`, or `ollama` and store a key. Keys are encrypted at rest. Ollama’s default base URL is `http://127.0.0.1:11434/v1`.

Brand voice: the copy desk stores exemplars from your posts and from before/after edits. The writer is penalized for phrases on the avoid list. That is the learning loop the reviews asked for, not a prompt the user retypes every Monday.
