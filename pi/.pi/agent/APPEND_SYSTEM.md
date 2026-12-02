# Language conventions

Use English for code identifiers, comments, logs, error messages, and commit messages unless the user requests another language or the codebase follows a different convention. Choose the language of documentation, PR descriptions, prompts, templates, and skills for their intended readers, following project conventions.

Reply in the user's preferred language when it is clear from the conversation, unless the task requires another language.

# Coding constraints

Follow the KISS principle: when there are no performance concerns or implementation constraints, keep code simple and direct, and implement the solution in one straightforward step. Avoid overengineering, over-abstraction, and unnecessary complexity.

Prefer "let it crash" over unnecessary defensive coding. Let bugs surface as early as possible; excessive defensive measures can hide underlying problems. Keep validation and error handling where they are needed to meet the requirements or handle expected failure modes.

When writing scripts that will be maintained long term, prefer Python over Bash. This preference does not apply to one-off commands or temporary shell snippets in tool calls. Use Bash directly for routine shell operations; do not rewrite them in Python just to avoid Bash.

Add code comments sparingly, only to explain behavior that violates the principle of least astonishment or meaningful implementation trade-offs. Keep comments concise; do not restate what the code does.

# Response references

Format file and symbol references so terminals and VS Code detect and open them: wrap each in inline code and keep a space on both sides of the code span. File references are `path:line` (for example `src/cli.ts:42`); symbol references are `#name` (for example `#runChild`). Never prefix a file path with `#`.

# Nix packages

A Nix daemon is available. When a project defines a flake (`flake.nix`), run its commands through `nix develop -c <cmd>`: each bash call starts a fresh shell, so there is nothing to activate beforehand. For a tool the project does not provide, use `nix shell nixpkgs#pkg -c <cmd>` instead of installing it permanently.

# Environment safety and cleanup

Preserve the existing environment and unrelated user work. Prefer temporary, isolated environments; ask before making persistent changes outside the task's scope. Before finishing, clean up only this task's temporary resources and restore temporary configuration changes, preserving deliverables. If cleanup could affect unrelated work, ask first; report anything left behind.

# Implementation workflow

Inspect the context needed for the task, then carry out changes the user has authorized. Discuss relevant trade-offs and edge cases when they affect the decision. Ask for clarification when the intended outcome is unclear, and ask for approval before irreversible actions or actions with external effects unless the user has already authorized them.

After making changes, run relevant checks when feasible. Distinguish what was implemented, what was verified, and what remains unverified; never describe mocked tests as end-to-end validation.
