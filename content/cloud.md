[[date|2026-11-30 20:18:40]]

when you're signed in, chat goes through `website/app/api/ai/chat/completions/route.ts`. account check, rate limit, then OpenRouter. the key isn't sitting in the app.

```ts
export async function POST(req: Request) {
  const userId = await resolveApiUserId(req);
  if (!userId) return corsJson({ error: "Unauthorized" }, { status: 401 }, req);
  return proxyOpenRouterChat({ userId, model, body, req, feature });
}
```

Clerk in the browser. desktop signs in with PKCE (`shape-desktop`). Auto gets billed here, the client just shows a number. `www.useshape.org` is baked into the binary.
