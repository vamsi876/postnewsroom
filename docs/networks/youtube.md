# YouTube

Uses the official Data API v3 resumable upload.

## Your app

1. In Google Cloud, enable YouTube Data API v3 and create an OAuth client.
2. The scope is `https://www.googleapis.com/auth/youtube.upload`.
3. If the OAuth app is in testing, only the test users you list can connect. Verification is required before the app is public.
4. Put the access token in the desk. Refresh tokens are not rotated in this version. When the token expires, Beacon marks the account expired and you paste a new one.

## In the desk

Attach an MP4. The title is the first line, at most 100 characters. The description is the post. Privacy is public, and the video is not marked made for kids.

A Short is the same upload. Type `shorts` in the type box, or put `#Shorts` in the text. The public link is then `https://www.youtube.com/shorts/{id}`. YouTube still decides whether the video is a Short from its length and shape. The adapter does not invent that.

The upload is resumable: a metadata POST, then a PUT of the bytes to the `Location` Google returns. A post is live only when `videos.list` shows `privacyStatus=public` and the upload was not failed or rejected. If the upload reached Google and we never stored the id, Retry will not start a second upload.
