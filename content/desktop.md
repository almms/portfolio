[[date|2026-11-30 19:52:41]]

it's a Tauri 2 window in `shape/`. [[React-icon.svg]] React in the window, [[Rust_programming_language_black_logo.svg]] rust underneath for disk, git, the shell, the agent. production just exports the Next app as static files and Tauri loads that.

the UI never talks to a model. clicks go through `lib/backend/commands.ts` and that's it.

`--fresh-window` is a second process with its own agent state, which i needed more than i expected. source is [useshape/shape](https://github.com/useshape/shape).
