# Pinterest

Uses the official v5 API at `https://api.pinterest.com/v5`.

## Your app

1. Create a Pinterest app and request the pins and boards scopes (`pins:write`, `boards:read`, `user_accounts:read`).
2. Trial access can post to the developer’s own boards. Standard access is Pinterest’s review for other accounts.
3. Copy the board id from the board’s details or from `GET /v5/boards`.

## In the desk

Paste the access token and the board id. Attach a JPEG or PNG. The image is sent as base64 in `media_source`. Pinterest does not have to download it. Video pins are refused with a sentence. Nothing is marked published until `GET /v5/pins/{id}` returns the pin. The public link is `https://www.pinterest.com/pin/{id}/`.
