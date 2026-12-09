export const connectFields: Record<string, { key: string; label: string; secret?: boolean }[]> = {
  bluesky: [
    { key: "identifier", label: "Handle" },
    { key: "appPassword", label: "App password", secret: true },
    { key: "service", label: "Service address (optional)" },
  ],
  mastodon: [
    { key: "instanceUrl", label: "Instance address" },
    { key: "accessToken", label: "Access token", secret: true },
  ],
  x: [
    { key: "apiKey", label: "API key" },
    { key: "apiSecret", label: "API secret", secret: true },
    { key: "accessToken", label: "Access token", secret: true },
    { key: "accessSecret", label: "Access secret", secret: true },
  ],
  linkedin: [
    { key: "accessToken", label: "Access token", secret: true },
    { key: "authorUrn", label: "Author URN (person or organization)" },
  ],
  threads: [{ key: "accessToken", label: "Threads access token", secret: true }],
  instagram: [
    { key: "accessToken", label: "Page access token", secret: true },
    { key: "igUserId", label: "Instagram business account id" },
  ],
  facebook: [
    { key: "pageAccessToken", label: "Page access token", secret: true },
    { key: "pageId", label: "Page id (optional if the token is a Page token)" },
  ],
  youtube: [
    { key: "accessToken", label: "Access token", secret: true },
    { key: "format", label: "Type shorts here for a Short, or leave blank" },
  ],
  tiktok: [
    { key: "accessToken", label: "Access token", secret: true },
    { key: "privacyLevel", label: "Privacy (PUBLIC_TO_EVERYONE, or SELF_ONLY before app audit)" },
  ],
  pinterest: [
    { key: "accessToken", label: "Access token", secret: true },
    { key: "boardId", label: "Board id" },
  ],
  google_business: [
    { key: "accessToken", label: "Access token", secret: true },
    { key: "location", label: "Location path (accounts/…/locations/…)" },
  ],
};

export const connectHelp: Record<string, string> = {
  bluesky: "Use an app password from Bluesky settings. The service address stays blank unless you use a different host.",
  mastodon: "Create an app on your instance and paste its access token. The address must be the public https URL.",
  x: "Paste the four keys from a user in your own X app. Text posts go out. Images are not uploaded in this version.",
  linkedin: "Paste a token with w_member_social and the person or organization URN. Text, images, and one video are sent to the official Posts API.",
  threads: "Paste a token from your own Meta app with threads_basic and threads_content_publish. Text posts work before images. Images need a public https APP_URL.",
  instagram: "Paste a Page token and the Instagram business account id. Attach an image or video. Meta downloads it from this server, so APP_URL must be public https.",
  facebook: "Paste a Page access token from your own Meta app. Text, a photo, or a video is published to that Page.",
  youtube: "Paste a token with youtube.upload. Attach an MP4. Put shorts in the type box, or add #Shorts to the description, for a Short.",
  tiktok: "Paste a token from your own TikTok app. A video is uploaded as a file. A photo is pulled from your public https address. Before TikTok audits the app, set privacy to SELF_ONLY.",
  pinterest: "Paste a token and the board id. Attach a JPEG or PNG. The image is sent with the pin. It does not need a public URL.",
  google_business: "Paste a token with business.manage and the location path. The summary is published as a local post. A photo needs a public https APP_URL.",
};
