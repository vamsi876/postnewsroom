# Instagram

Uses the Instagram Graph API for business and creator accounts at `https://graph.facebook.com/v22.0`. Personal accounts cannot publish this way.

## Your app

1. Create a Meta app, add Instagram Graph API, and connect an Instagram professional account to a Facebook Page.
2. Ask for `instagram_basic` and `instagram_content_publish`, plus `pages_show_list` and `pages_read_engagement` so you can find the account id.
3. App review is required before anyone outside your testers can connect.
4. Find the Instagram business account id: `GET /{page-id}?fields=instagram_business_account`.
5. Use a Page access token.

## In the desk

Paste the Page access token and the Instagram business account id. Attach one image or video. Text alone is refused before any request. Meta downloads the file from a 15-minute link on your public `APP_URL`.

The adapter creates a media container, reads `status_code`, then calls `media_publish`, then reads `permalink`. If the file is still processing, the target stops and tells you to check the account. Retry will not upload a second copy.
