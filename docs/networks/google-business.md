# Google Business Profile

Uses the Business Profile APIs: Business Information to check the location, and `mybusiness.googleapis.com/v4` to create a local post.

## Your app

1. In Google Cloud, enable My Business Business Information API and Google My Business API.
2. The scope is `https://www.googleapis.com/auth/business.manage`.
3. OAuth verification is required before anyone outside your test users can connect.
4. The location path looks like `accounts/123/locations/456`. You can read it from the Account Management API.

## In the desk

Paste the access token and the location path. Beacon reads the location title. A post is a `STANDARD` local post whose summary is the draft, cut at 1,500 characters. A photo or video is a `sourceUrl` on your public https `APP_URL`. The post is live only when Google returns `searchUrl`.

There is no search by our idempotency key. A crashed create stops in needs-attention instead of posting twice.
