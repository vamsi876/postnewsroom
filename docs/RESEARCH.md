# Research

Working name: **PostNewsroom**. An earlier pass used the placeholders Postpilot and Pulseboard. Postpilot is already an AI social product, so the name was dropped everywhere: UI, packages (`@postnewsroom/*`), Docker, CLI (`postnewsroom`), MCP server name, and docs. Repository: https://github.com/vamsi876/postnewsroom.

Compiled 9 Dec 2026. Quotes are from pages or X posts opened during research. Competitor roundups are used only where they quote a review site or Metricool’s own policy. Reddit threads that returned 403 are not quoted. Nothing here is attributed to Product Hunt.

## Metricool, as sold

Metricool is a closed, human-first scheduler with a bolted-on assistant. From its own docs and pricing pages (fetched Dec 2026):

- Planner with drag-and-drop, per-network previews, best-time hints, autolists, CSV bulk, drafts.
- Networks: Instagram, Facebook, YouTube, LinkedIn, TikTok, X, Pinterest, Threads, Bluesky, Google Business, Twitch. X is a paid add-on (about $10 / €10 per connected account per month, from Starter). LinkedIn is not on the free plan.
- Analytics across organic and ads (Meta, Google, TikTok). Free history is 30 days. Reports export PDF and PowerPoint on paid plans, often watermarked on free.
- Unified inbox for comments, DMs, and Google reviews. It cannot delete or hide comments.
- SmartLinks (link-in-bio), hashtag tracking, competitor profiles (5 on free, more on paid), campaign dashboards, Metricool Studio (paid natural-language reports).
- Brands, roles, and an approval system. Approvals, client roles, and the API start on Advanced (from about $53/month) or Custom. The free plan is one brand and 20 posts a month.
- An MCP connector for Claude and ChatGPT exists, including on free, but it inherits plan limits. A reviewer on X asked them to accept file upload over MCP instead of requiring Drive.

Pricing snapshot used here: Free $0, Starter from $20/month (5 brands) or $36 (10), Advanced from $53. Treat these as the public pages on 9 Dec 2026, not a contract.

## What the reviews actually complain about

Ranking counts independent sources, not individual reviews. Sources: Trustpilot (S1, 716 reviews, 4.1), G2 (S2, 4.4 from 113), Capterra (S3), OMR (S4), checkthat.ai (S5), and competitor write-ups only when they quote those sites (S6–S10), plus X posts.

| Rank | Pain | Why it shaped v0.1 |
|---|---|---|
| 1 | Posts marked published that never went live, double posts, no error | Verified publishing |
| 2 | Auto-renewals and refused refunds | No hosted billing in v0.1. Self-host has no subscription |
| 3 | Support loops, including the “Bruno” bot | Plain-language errors in the product, not a chatbot deflection |
| 4 | Accounts disconnect and fail silently | Wire / connection-health agent warns every admin |
| 5 | Approvals, API, X, and LinkedIn paywalled | Governance, API, MCP, CLI, and X/LinkedIn adapters are in the OSS edition |
| 6 | Clunky multi-brand workflow and stiff reports | Workspaces and brands now; flexible report templates later |
| 7 | Missing formats (carousels, thumbnails, LinkedIn tags) | Stubbed honestly |
| 8 | Meta restricting accounts after a scheduler connected | Official APIs only. No scraping |

Evidence worth keeping:

- Trustpilot, 8 Dec 2026: scheduled reels were replaced by drafts with auto-publish off, so posts did not go out.
- Trustpilot, 11 Oct 2026: “Posts scheduled, said published but never showed up on social media.”
- Trustpilot, 9 Jun 2026: errors while posting, and accounts disconnecting after weeks of posts were scheduled.
- checkthat.ai quotes a reviewer: “metricool is SO BUGGY. It double posted my content…”
- MarketSplash: Metricool can mark Instagram and TikTok posts published once they reach the phone, even when auto-publish is off. The advice that matches this product: confirm a public link before calling a post done.
- Capterra: an annual renewal charged without a useful warning (“Que me cobraron sin avisar una renovación anual. Perdí 638€…”). Another reviewer was charged after cancelling. G2 describes a large auto-renewal on an inactive account.
- Trustpilot, 11 Oct 2026: “Bruno”, the AI support agent, asked for the same information in a loop.
- X, @cxedleadership: Metricool’s support and AI kept asking the same questions. Two weeks later, still no answer. https://x.com/i/status/2121438858030313828 and https://x.com/i/status/2127625131321377035
- G2: reconnecting accounts “more often than I should.” AInfluencer: a disconnected account fails silently.
- OmniSocials: X is $10 per account; approvals, Zapier, and the API sit on Advanced or Custom.
- G2, Starter plan: no approval workflow, so a second pair of eyes means holding a draft by hand.
- X, in Spanish: in Metricool the API is for paid plans. https://x.com/i/status/2122012308708700399
- Capterra, Dayna L.: manual publish notifications go to the account owner, which breaks a team.
- Capterra, 6 Nov 2026, the one explicit AI wish: the reviewer wanted the AI to capture their brand voice. Metricool’s reply was “customize the prompt,” which is manual, not learned.
- X, @acpul_: please let MCP upload files, not only Drive. https://x.com/i/status/2122106994521997479
- X, @Sutracodesz and @vagifsam: people are already building schedulers whose main user is an agent, with a human approving. https://x.com/i/status/2125496796608975010 and https://x.com/i/status/2127787978894578168
- X, @julienverse: agents find trends and draft; the human approves over coffee. https://x.com/i/status/2127824998664483270
- MarketSplash, quoting community threads: an approval should attach to the exact draft and reset after edits; an agent should get draft and read scopes, with scheduling on a separate credential.

Trustpilot’s own summary also praises fast support. The pattern is inconsistency, not universal failure. Billing complaints are why v0.1 does not ship a hosted plan with auto-renew.

## Open-source neighbors

**Postiz** (AGPL-3.0) is the closest product. Next.js, NestJS, Prisma, Postgres, Redis, Temporal. It has scheduling, analytics, a public API, and an MCP/CLI story. Its own comparison says the agent still cannot read or reply to comments. Growth stories on X credit the rebuild for agents (a third-party MRR figure, not verified here). Postiz is a copilot on a scheduler. PostNewsroom is a newsroom with a policy layer: scoped credentials, version-bound approvals, an audit trail, and verified publishing.

**Mixpost Lite** is MIT and thin: Facebook Pages, X, Mastodon, a calendar, basic analytics. Inbox, approvals, AI, API, and MCP sit in paid Pro or Enterprise licenses. That split is the thing this license and this edition refuse to copy.

**Buffer, Hootsuite, Sprout.** Buffer has MCP on every plan and approvals on Team. Hootsuite’s Perch MCP is draft-only, with approvals at a high per-seat price. Sprout’s Trellis is a insights conversation, not a publishing desk.

## What v0.1 took from this

1. A post is published only after a public permalink is confirmed. Otherwise it is `NEEDS_ATTENTION` with a reason and a fix.
2. Retries look up an existing record, or refuse to send again, so they cannot double-post.
3. Connection health warns every admin before a token dies.
4. One queue for the desk: editor, planner, writer, copy desk, inbox, insights, trend scout (always gated), slot, and wire.
5. Brand voice is learned from the brand’s posts and from human edits. That was the explicit AI request.
6. Scopes are read, draft, schedule, publish, reply, and spend. An edit changes the content hash and kills the approval.
7. MCP (with direct media upload), REST, CLI, and webhooks ship in the open-source edition. So do approvals, roles, and client links.
8. Bring your own model: OpenAI-compatible, Anthropic, xAI, Ollama, or the built-in demo model.

Networks with real adapters in v0.1: Bluesky, Mastodon, X, LinkedIn, using credentials the user supplies. Other Metricool networks are demo-able and otherwise stubbed in the UI on purpose.
