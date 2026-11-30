[[date|2026-11-30 20:18:07]]

so this is the actual agent. it's rust.

the window is just a webview. it fires `send_chat_message` in `src-tauri/src/agent/commands/send_chat.rs` and then i don't really think about the UI anymore. `src-tauri/src/agent/commands/run_turn.rs` is the loop. it keeps going until the model just talks instead of calling tools.

i got tired of stuffing every tool into the prompt, the schema gets stupid. a turn starts with files, git, a shell, web search. if it wants the browser or reverse or plugins it has to `load_tools`. `src-tauri/src/agent/decide.rs` always says Code right now. i was going to do ask/plan properly and then didn't.

```rust
TurnDecision {
    capability: Capability::Code,
    packs,
    confident: true,
}
```

`src-tauri/src/agent/prompts/SYSTEM.MD` is the thing that's always in the prompt. i try keep it small. the long how-to-use-git stuff is skills, it `load_skill`s them. claude and gpt get slightly different extra text because they behave different.

whatever's open, git status, lints, a map of the repo, that's the context (`src-tauri/src/agent/context/mod.rs`). search is bm25 and ripgrep smashed together in `src-tauri/src/agent/index/hybrid.rs`. embeddings if that's on.

code mode can go for a long time because long builds actually need it. if it greps the same thing twice in one turn i treat that as it being stuck. `wait` is capped. fail an edit three times on the same file and it has to read it again. sometimes it just thinks and never does anything so the loop nags it.

```rust
'outer: loop {
    if config.cancel.is_cancelled() { break; }
    if loop_count >= config.max_loops {
        final_full_response.push_str(
            "\n\nPaused after a long stretch of tool work (safety checkpoint). Say **continue** and I’ll pick up where I left off.\n",
        );
        break;
    }
    loop_count += 1;
}
```

tools all hit `src-tauri/src/agent/tools/dispatch/mod.rs`. if a tool panics i skip it instead of killing the whole turn. patches are the codex `*** Begin Patch` thing, or a normal `edit_file`. untrusted folders can't write. i refuse `.env` and keys in `src-tauri/src/agent/security/paths.rs`.

chat mode is a scratch folder so it can't nibble the repo. it can spawn a few little threads (`src-tauri/src/agent/subagents.rs`), the parent gets a dump when they finish.

signed in, the model stream goes through the website so Auto actually counts. signed out with `OPENROUTER_API_KEY` in env it just talks to OpenRouter from your machine.
