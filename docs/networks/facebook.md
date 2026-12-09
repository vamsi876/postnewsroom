# Facebook Pages

Uses the Graph API at `https://graph.facebook.com/v22.0`.

## Your app

1. Create a Meta app and add Facebook Login.
2. Ask for `pages_manage_posts`, `pages_read_engagement`, and `pages_show_list`.
3. App review is required before Pages you do not admin can be connected. Page admins and app testers can connect before review.
4. Exchange a user token for a Page access token: `GET /me/accounts`.

## In the desk

Paste the Page access token. The Page id is optional when the token is already a Page token. Beacon calls `GET /me`.

Text goes to `/{page-id}/feed`. A photo or video is uploaded as the file itself, not as a URL. The public link is `permalink_url`. There is no search by our idempotency key, so a crashed upload stops in needs-attention instead of posting twice.
