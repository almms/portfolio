## Run

```
npm i
npm run dev
```

## Markdown

there is no real markdown engine. `src/wiki.ts` reads each `content/<id>.md` (the id has to match `categories.ts`) and `content/contact.md` for the header. a blank line starts a new paragraph. two lines in a row in the same block become one paragraph with a `<br>`. `##` / `###` are headings. ````` fences are code blocks.

everything special is `[[...]]`, pieces split on `|`.

```
[[date|2026-11-30 18:04:12]]
```

that stamp is pulled out of the body and shown under the section. format is `YYYY-MM-DD HH:mm:ss`.

```
[[/images/1/base.png|left|under|scale=2.9]]
[[/images/1/base.png|hover=/images/1/other.png|right|12rem]]
```

a path starting with `/` is a file in `public/`. flags after the path:

- `left` / `right` / `center` — where it sits. default is right
- `under` / `below` — own row, still uses left/right/center. without `under` the text wraps around it
- `scale=2` — width is `11rem * scale` (images) or `1.1em * scale` (inline wiki icons)
- `12rem` / `40%` — exact width, skips scale
- `hover=/images/1/other.png` — swap picture on hover
- any other bit is alt text

```
[[ducks]]
[[Blender_logo_no_text.svg]]
```

`ducks` is the 3d box. a name that is not a `/` path and not `date`/`ducks` is a wikipedia file, inlined next to the words (the after effects / blender / vscode icons).

normal markdown still works for the boring bits:

```
[Shape](https://useshape.org)
`src-tauri/src/agent/decide.rs`
`lib/backend/commands.ts:40`
```

`[text](url)` is a link. twitter / github / discord get the little brand icon. ``code`` is inline. if it looks like a path under `shape/`, `src-tauri/`, `lib/`, `agent/` and so on, it becomes a chip with a file-type icon and a link to that file on `useshape/shape`.

images for a category live in `public/images/<n>/`. about is `1`, ducks is `2`, … console is `8`, website is `9`. comments has no image folder. key icons are `public/icons/keys/`. the duck mesh is `public/models/ducks.glb`.

comments are a json file at `data/comments.json`. `npm run dev` and `npm start` both read/write that file through `/api/comments`. one comment per ip per day. in docker, mount `/app/data` so comments survive rebuilds.

## Build

```
npm run build
```

typecheck, bundle, png/jpg/gif → webp.
