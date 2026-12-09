# LinkedIn

Uses the Posts API at `https://api.linkedin.com/rest/posts` with `LinkedIn-Version: 202510`.

## Your app

1. Create a LinkedIn app and request the Share on LinkedIn product, which grants `w_member_social`.
2. Organization posts need the Community Management API and an organization URN (`urn:li:organization:…`). Member posts use `urn:li:person:…`.
3. LinkedIn reviews that product before it works outside your app’s developers.

## In the desk

Paste the access token and the author URN. Text is a post with no media. Images are initialized, uploaded, and attached. One video is uploaded in the parts LinkedIn returns, then finalized. Images and a video together are refused before any request. The public link is `https://www.linkedin.com/feed/update/{urn}/` after `GET /rest/posts/{urn}` succeeds.

X still does not upload images. LinkedIn does.
