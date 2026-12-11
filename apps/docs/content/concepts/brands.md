---
title: Brands
description: A brand holds the voice, the timezone, and the accounts a post can target.
---

A brand is the thing you publish as. Northwind Coffee in the demo seed is `br_coffee`. Posts, accounts, and the voice notes belong to a brand, and a brand belongs to one workspace.

The timezone is used when the desk suggests a slot. Best hours on the seeded brand are 9 and 15, which is why Write prefills a time. Voice notes are what the writer agent scores against. They are not sent to the network.

Create a brand with `POST /v1/brands` when you have the `draft` scope. List them with `GET /v1/brands`. The CLI command is `pnpm cli brands`.
