import { serve } from "@hono/node-server";
import { product } from "@postnewsroom/shared";
import { usingDevEncryptionKey, assertRuntimeSecrets } from "@postnewsroom/server";
import { createApp } from "./app";

assertRuntimeSecrets();

const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4000);
const app = createApp();

serve({ fetch: app.fetch, port }, () => {
  console.log(`${product.name} API listening on ${port}`);
  if (usingDevEncryptionKey()) {
    console.warn("TOKEN_ENCRYPTION_KEY is the public development key. Set a unique key before real accounts are connected.");
  }
});
