---
title: Overview
description: What PostNewsroom is, what this edition can do, and where to start.
---

PostNewsroom 0.2 is an open-source social media desk. Agents write and file. You approve the exact text. A post is marked published only when the network returns a public link.

## What you can do

Schedule one draft across the networks you connect. Every official adapter is live in this edition: Bluesky, Mastodon, X, LinkedIn, Threads, Instagram, Facebook Pages, YouTube, TikTok, Pinterest, and Google Business. You supply the credentials. Practice accounts can publish inside this server, with a `demo.social` link, and never call the network.

The desk, the HTTP API, the `postnewsroom` CLI, and MCP all talk to the same queue. An edit after approval invalidates that approval. Retry does not invent a second copy when the first send already reached the network.

## Where to go next

Start with the [quickstart](/quickstart) if you want a scheduled post on your machine. Read [workspaces](/concepts/workspaces) when you are deciding who can approve. The [API reference](/api-reference) is generated from the OpenAPI document, so it lists the routes the server actually registers.

## How these docs stay honest

The guide pages describe the code in this repository. The API pages are built from `apps/docs/openapi/openapi.json`. CI fails when that file drifts from `apps/api/src/app.ts`. Each page also has a Markdown copy, listed in [llms.txt](/llms.txt).
