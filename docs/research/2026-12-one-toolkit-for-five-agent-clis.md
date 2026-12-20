# Research: How to ship one agent toolkit to Claude Code, Codex, Grok Build, Gemini CLI and Cursor?

_3 researchers, combined by claude-work_

## Answer

You can share most of the toolkit's content across platforms, but not its packaging. Hooks are the part where silent failures would hurt a security toolkit most.

- **Write once:** `skills/*/SKILL.md`, the MCP server code, the hook scripts and the AGENTS.md text.
- **Per platform:** the manifests, marketplace files, subagent definitions, commands, MCP config files and hook *registration*.

**Your target list is smaller than it looks:**
- **Cursor is now part of Grok Build.** It was renamed on 2026‐11‐30. Grok Build has two front ends: the `grok` terminal tool and the desktop Agents Window, which is the old Cursor app.
- **Gemini CLI is being replaced by Antigravity CLI.** Consumer users moved over on 2026‐06‐18. Gemini CLI still runs for paid API key and enterprise users.

**Your Claude marketplace already mostly works in two places.** Codex installs from `.claude-plugin/marketplace.json`, and the `grok` terminal tool says it reads Claude plugins with no setup. Trail of Bits ships its security skills to Codex this way.

**Plan:**
- Keep `.claude-plugin/` as the main source.
- Add or generate manifests for the Agents Window (`.cursor-plugin/`) and Antigravity.
- For each platform, run a real session where a guard hook must block a known-bad call. Several platforms let the call through when a hook fails, and plugin updates can quietly disable hooks.

**Shared standard:** Agent Plugins (v1.1.0) covers only skills, MCP and hooks. Claude Code doesn't read it.

**Tools and examples:** Rulesync and wshobson‐style adapters can generate most of the per-platform files. No tool translates hooks between platforms in a way anyone has verified.

## Findings

**What you can share**
- **Skills are the most portable part.** A skill folder with `SKILL.md` (`name` + `description`) loads on every target [2/3]. Researcher 2 warns that some frontmatter fields are silently ignored outside Claude:
  - `disable-model-invocation`: Codex and Gemini ignore it, so a "user-only" skill can run on its own.
  - `context: fork`, `model` and `effort`: work only in Claude.
  - `.agents/skills/` is the folder most tools read.
- **AGENTS.md:** Claude Code reads it only when there is no CLAUDE.md (since v2.1.277, Sept 2026). The workaround is an `@​AGENTS.md` import at the top of CLAUDE.md [3/3]. Antigravity plugins ignore a root AGENTS.md and want it at `rules/AGENTS.md` [1/3, R1].
- **MCP config differs per platform even when the server code is shared:**
  - Codex's open-format `mcp.json` needs a transport `type` [1/3, R1].
  - Codex uses `http_headers` where the others use `headers` [1/3, R3].
  - Antigravity uses `mcp_config.json`, and Gemini puts servers inside `gemini-extension.json` [1/3, R1; Gemini's location 2/3].

**Agent Plugins open standard**
- It uses a root `plugin.json`, `skills/`, `mcp.json` and (in 1.1) `hooks.json`, with vendor-specific data under `extensions` keys. Agents and commands aren't covered [2/3; R2 saw only 1.0, see Disagreements].
- Codex prefers it, the Agents Window and Antigravity accept it, and Claude Code does not [3/3].
- A plugin that ships both layouts can pass `claude plugin validate` and still fail at runtime, because Claude Code expands `${CLAUDE_PLUGIN_ROOT}`, not `${PLUGIN_ROOT}` [1/3, R2].

**Codex**
- It installs from Claude marketplaces with `codex plugin marketplace add owner/repo` [3/3].
- Hook processes get `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` "for compatibility" [2/3].
- Plugin hooks are restricted [2/3, official docs]:
  - they work only in manually installed desktop plugins;
  - they make a plugin ineligible for the public directory;
  - they must be trusted before they run.
- Hooks are trusted by content hash, so any change to the bundle disables them. The tool call then proceeds with only a `PreToolUse Failed` message [1/3, R2, secondary].
- Subagents are TOML files, so your Markdown agents need conversion [2/3]. The docs don't say whether plugins can ship agents [2/3].
- A broken root `plugin.json` takes priority over the other manifests and can install the plugin with no MCP server and no error (Codex 0.169) [1/3, R3].

**Grok Build: `grok` terminal tool**
- **What it reads:** xAI's docs say it is "fully compatible with Claude Code with zero configuration." It reads Claude marketplaces, plugins, skills, agents, hooks, CLAUDE.md and AGENTS.md [2/3, R1 and R2; R3 confirms skill folders].
- **Install and limits:**
  - Plugins are off until enabled and need `--trust`.
  - Plugin agents can't declare hooks or `mcpServers`.
  - `managed-settings.json` is only advisory, which matters for enterprise security controls [1/3, R2].
- **In practice, Claude plugin hooks break** [1/3, R3, detailed issue on Grok 1.0.34]:
  - the plugin's hooks didn't load (the reporter suspects trust gating);
  - payload keys are camelCase (`toolName`), which breaks snake_case scripts;
  - output from a hook that allows the action is discarded, so context injection does nothing;
  - extra Stop events fire on shutdown.
- On Ctrl‐C or an API error, Grok fires `StopCancelled`/`StopFailure` instead of `Stop` [1/3, R2, one PR].
- Grok ranks Claude marketplace clone paths above its own installs. Keep generated per-platform builds out of `plugins/`, or Grok may load the wrong copy [1/3, R3].

**Grok Build Agents Window (formerly Cursor)**
- **Formats:** a root `plugin.json` (skills and MCP) or `.cursor-plugin/plugin.json`, which adds rules, agents, commands and hooks [2/3].
- **Placeholder:** it uses `${CURSOR_PLUGIN_ROOT}`, not `${PLUGIN_ROOT}` [2/3].
- **Claude plugins:** loading `.claude-plugin` plugins isn't documented [2/3]. One developer reports it works anyway [1/3, R2].
- **Claude hooks:** a "Third-Party Imports" toggle (on by default) maps Claude hook events and tool names, e.g. `Bash`→`Shell`. Some events, such as `Notification`, aren't supported. Exit code 2 blocks the action; any other non-zero exit lets the call go ahead [1/3, R3, official docs].
- **Subagents:** read from `.cursor/agents`, `.claude/agents` and `.grok/agents`, with their own frontmatter fields [1/3, R1].

**Gemini CLI and Antigravity**
- Gemini CLI stopped serving consumer users on 2026‐06‐18. Extensions become "Antigravity plugins", and Google says features won't map 1:1 [3/3].
- **Gemini extension format:** `gemini-extension.json`, TOML commands, `skills/`, `agents/*.md` (preview) and `hooks/hooks.json`. Install with `gemini extensions install &lt;url&gt;` [2/3].
- **Gemini hook pitfalls:**
  - Events are named `BeforeTool`, `AfterTool` and so on [2/3].
  - A deny written in Claude's format is treated as allow [1/3, R2].
  - Timeouts are in milliseconds, and a hook that times out lets the call go ahead [1/3, R2].
  - Every update that changes hooks, skills or MCP servers asks for consent again, and extensions start with only a minimal environment [1/3, R2].
- **Antigravity plugin format** [1/3, R1, the only researcher who opened its docs]:
  - root `plugin.json` or `.antigravity-plugin/plugin.json`;
  - `skills/`, `agents/*.md`, `rules/`, `mcp_config.json`;
  - its own `hooks.json` with `PreInvocation`/`PostInvocation` events;
  - `commands/` isn't loaded, so convert commands to skills;
  - Agent Plugins 1.0 and 1.1 are supported;
  - validate with `agy plugin validate --strict`.

**Real multi-platform projects**
- **trailofbits/skills** is a security toolkit that installs on Codex straight from its Claude marketplace, with no Codex-specific files. It has no instructions for Cursor or Gemini [3/3].
- **wshobson/agents** writes everything in Claude format and uses `tools/adapters/` to generate Codex TOML, Antigravity, Copilot, OpenCode and Pi outputs, checked in CI [2/3]. Commands become skills, and Codex copies are split to fit an 8 KB limit [2/3]. Hooks and MCP config are shipped only for Claude Code [1/3, R2].
- **PostHog/ai-plugin** keeps one repo with manifests for Claude, Codex, Cursor, Antigravity and Gemini, plus a daily sync job [1/3, R1].
- **cooklang-skills** ships 14 skills and one MCP server to Claude, Codex, Cursor, VS Code and Gemini, with a CI check for skill drift [1/3, R3].
- **Redocly's write-up:** one shared `skills/` folder and `.mcp.json`, plus a manifest per platform. They added a CI check that fails when version numbers disagree. Directory review took about 2 weeks for Codex and about 6 weeks for Cursor [1/3, R3].
- **DUNE/marketplace** ships Claude and Cursor plugins plus an `install.sh` for other agents [1/3, R2].

**Generators**
- **Rulesync** generates rules, MCP, commands, subagents, skills and hooks from one source. Support is uneven, and Gemini CLI isn't a target [2/3].
- **Others:** Ruler (subagent output is experimental), AgentSync and the compound-plugin converter [1/3, R3]; cc-plugin-to-codex, plugin-crosswalk and plugin-portability [1/3, R1, unchecked].
- **hookparity** only lints hook configs against the docs; it doesn't run the real agents [1/3, R2]. No researcher found a verified hook translator [2/3].

## Disagreements

- **Are Cursor and Grok Build separate products?** R1 says Cursor was renamed Grok Build on 2026‐11‐30 and confirmed that cursor.com/docs now redirects (308) to docs.grok.com. R2 and R3 treat them as separate. R1's evidence is stronger, and it fits the others' findings: their "Grok" observations match the terminal tool and their "Cursor" observations match the Agents Window.
- **Does Agent Plugins cover hooks?** R2 says no (1.0 has skills and MCP only), but R2 used a secondary August source and didn't open the spec. R1 and R3 opened the spec and found v1.1.0 with `hooks.json`. Trust R1 and R3.
- **When did Codex plugin hooks start working?** R3 cites a blog saying they were on by default in v0.131 (low-medium confidence). R2 cites a December blog saying they were ignored until v0.175 and now need an `extensions.com.openai.hooks` entry. Both are secondary. The official docs (R1, R3) confirm only the restrictions listed above, so test this yourself.
- **Do Codex hooks fire only for Bash?** R2 reports this with low-medium confidence and says it may be outdated. Nobody else confirms it.
- **Does Grok set `CLAUDE_PLUGIN_ROOT`?** xAI's docs say yes [R2], and the undated agentcompat matrix says no. The docs are stronger evidence. R1 adds that the Agents Window expands it only in MCP config.
- **Do Grok plugin hooks just work?** R1 relays xAI's claim of full compatibility. R3's issue shows Claude plugin hooks failing to load and the payload mismatches above. The issue shows real behaviour, so assume you'll need adapters or a bridge script.
- **`agy plugin import gemini`:** R3 cites it from Google's post and a migration page it didn't fetch. R2 says the Google post doesn't mention it. It's unresolved.

## Open questions

- Does Codex run a Claude plugin's `agents/` and `hooks/hooks.json` unchanged? Install the toolkit and check `/hooks` and `codex plugin list`.
- Does the Agents Window load `.claude-plugin` plugins when Third-Party Imports is on? Its docs don't say.
- Is Grok's hook trust gate a bug or by design? The issue was closed without an answer from xAI.
- Do Antigravity's `PreInvocation` hooks block calls the way Claude's `PreToolUse` does? This is critical for guardrails.
- Will Claude Code adopt Agent Plugins? Anthropic isn't on the steering committee (R1).
- Is Gemini CLI worth supporting now that it serves only paid API key and enterprise users? That depends on your users.

## Sources

**Specs and official docs**
- https://agentskills.io/specification
- https://agent-plugins.org/specification
- https://agent-plugins.org
- https://agents.md
- https://code.claude.com/docs/en/plugins-reference
- https://claude.com/changelog/claude-code-reads-agents-md
- https://developers.openai.com/plugins/build/plugins
- https://developers.openai.com/codex/plugins/build.md
- https://learn.chatgpt.com/docs/hooks
- https://learn.chatgpt.com/docs/agent-configuration/subagents
- https://docs.grok.com/build/features/skills-plugins-marketplaces
- https://docs.grok.com/build/features/hooks
- https://docs.grok.com/build/features/subagents
- https://docs.grok.com/build/agents-window/reference/plugins
- https://docs.grok.com/build/agents-window/subagents
- https://docs.grok.com/build/agents-window/reference/third-party-hooks
- https://docs.grok.com/build/agents-window/skills
- https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/09-plugins.md
- https://cursor.com/docs/reference/plugins
- https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/
- https://antigravity.google/docs/build-plugins/
- https://antigravity.google/docs/cli/gcli-migration
- https://geminicli.com/docs/extensions/reference/
- https://geminicli.com/docs/hooks/
- https://github.com/google-gemini/gemini-cli/discussions/27274

**Projects**
- https://github.com/trailofbits/skills
- https://raw.githubusercontent.com/trailofbits/skills/main/README.md
- https://github.com/wshobson/agents
- https://github.com/PostHog/ai-plugin
- https://github.com/cooklang/cooklang-skills
- https://github.com/DUNE/marketplace

**Tools**
- https://github.com/dyoshikawa/rulesync
- https://raw.githubusercontent.com/dyoshikawa/rulesync/main/README.md
- https://github.com/intellectronica/ruler
- https://github.com/yelmuratoff/agent_sync
- https://socket.dev/npm/package/@​every-env/compound-plugin
- https://pypi.org/project/cc-plugin-to-codex/
- https://github.com/hiivmind/plugin-portability
- https://github.com/LeeGyeongPil/hookparity
- https://github.com/tainguyen091994/agentcompat

**Issues and practitioner write-ups**
- https://dev.to/havronskyi/one-plugin-many-ai-coding-clients-how-we-ship-to-claude-code-codex-and-cursor-48cm
- https://github.com/stuinfla/ruvnet-brain/issues/301
- https://github.com/toolboxmd/marketplace/issues/52
- https://github.com/gsd-build/get-shit-done/issues/3603
- https://github.com/amirlehmam/wmux/pull/259
- https://github.com/akunzai/agent-skills/pull/227
- https://startdebugging.net/2026/08/agent-plugins-1-0-vs-vendor-specific-plugin-formats/
- https://codylindley.github.io/ai-harness-engineering-compatibility-matrix/
- https://getknack.ai/blog/skill-md-compatibility-matrix
- https://okshubh.in/writings/agent-hooks-same-everywhere
- https://redreamality.com/blog/codex-cli-0-177-config-flag-cloud-removal-plugin-hooks/
- https://codex.danielvaughan.com/2026/03/26/agentic-primitives-codex-claude-gemini/
- https://codex.danielvaughan.com/2026/05/18/codex-cli-v0131-release-guide-unified-mentions-plugin-marketplace-python-sdk-tui/
- https://flaviocopes.com/ai-glossary/plugins/

**News**
- https://www.engadget.com/2331630/cursor-has-been-officially-grok-ified/
- https://tech.yahoo.com/ai/deals/articles/spacex-rebrands-cursor-grok-build-230805066.html
- https://virtualizationreview.com/articles/2026/08/06/cloud-giants-back-agent-plugins-for-cross-client-ai.aspx
- https://infoworld.com/article/4224410/
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

## Researcher reports

<details><summary>Researcher 1 (claude-work)</summary>

## Answer
You can write the skills, the MCP server code, the hook scripts and the AGENTS.md text once. The manifests, subagent files, commands and hook *registration* still need a separate file per platform. Two facts change your target list. Cursor was renamed **Grok Build** on 2026‐11‐30, so those two names are one product with a desktop Agents Window and a `grok` terminal tool. Google replaced **Gemini CLI** with **Antigravity CLI** for consumer plans on 2026‐06‐18; Gemini CLI still runs only on paid API keys and enterprise plans. Your Claude Code marketplace already loads almost unchanged in two places: Codex reads `.claude-plugin/marketplace.json`, and the Grok terminal tool says it reads Claude Code plugins, skills, agents and hooks with no setup. For one shared package, the new vendor‐neutral **Agent Plugins** spec (version 1.1.0) covers only skills, MCP and hooks, so subagents and commands stay per‐platform. Real projects such as PostHog/ai-plugin and wshobson/agents keep one source and either add a manifest per platform or generate the formats.

## Findings
1. **Agent Skills (`SKILL.md`) is the most portable piece.** A skill is a folder with `SKILL.md` containing required `name` (1–64 characters, matching the folder name) and `description`. Optional fields are `license`, `compatibility`, `metadata` and an experimental `allowed-tools`. A `skills-ref validate` tool checks them. Every platform below loads `skills/&lt;name&gt;/SKILL.md`. https://agentskills.io/specification (high)
2. **Agent Plugins 1.1.0 is published, but small.** It has a root `plugin.json` (only `$schema` and `name` required) and three portable parts: `skills/`, `mcp.json` and `hooks.json`. It defines five hook events (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`). Hook `command` must be a single executable token, not a shell string. `${PLUGIN_ROOT}` and `${PLUGIN_DATA}` are expanded. Vendor-specific data goes under reverse-domain `extensions` keys. Agents and commands are not covered. The steering committee lists Amazon, Cursor, Microsoft, OpenAI and Vercel; the page names no Anthropic or Google member. https://agent-plugins.org/specification , https://agent-plugins.org (high)
3. **Claude Code (your current format).** It uses `.claude-plugin/plugin.json` with `skills/`, `commands/`, `agents/`, `hooks/hooks.json`, `.mcp.json`, `.lsp.json`, `bin/`, monitors and more. `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` are provided, and `claude plugin validate` checks the result. The reference does not mention loading the open root `plugin.json`. https://code.claude.com/docs/en/plugins-reference (high)
4. **Claude Code reads AGENTS.md only when there is no CLAUDE.md** (reported for v2.1.277, Sept 2026). The other route is an `@​AGENTS.md` import at the top of CLAUDE.md. I could not open Anthropic's own changelog page, so this rests on secondary reports. https://claude.com/changelog/claude-code-reads-agents-md (not opened), https://infoworld.com/article/4224410/ (medium)
5. **Codex plugins**
   - **Manifest:** new packages should use the open root `plugin.json` with OpenAI-specific fields under `extensions.com.openai`. `.codex-plugin/plugin.json` still works as a fallback.
   - **Marketplace files:** `.agents/plugins/marketplace.json`, or the legacy `.claude-plugin/marketplace.json`. Install with `codex plugin marketplace add owner/repo`.
   - **Hook compatibility:** hook processes get `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` "for compatibility with existing plugin hooks".
   - **MCP gotcha:** the scaffold's `.mcp.json` can't just be renamed to `mcp.json`, because the open format requires a transport `type`.
   - **Hooks limit:** plugin hooks work only in manually installed desktop plugins and make a plugin ineligible for the public directory.

   https://developers.openai.com/plugins/build/plugins (high)
6. **Codex hooks and subagents.** Hooks go in `hooks.json` under `~/.codex`, `.codex` or a plugin. Event names follow Claude's (`PreToolUse`, `PostToolUse`, `SessionStart`, `Stop`, `SubagentStart`, and others). They are on by default and must be reviewed and trusted before they run. Subagents are **TOML** files (`name`, `description`, `developer_instructions`) in `~/.codex/agents/` or `.codex/agents/`, so your Markdown agents need conversion. The docs don't say whether plugins can ship agents. https://learn.chatgpt.com/docs/hooks , https://learn.chatgpt.com/docs/agent-configuration/subagents (high)
7. **Trail of Bits' security skills install in Codex unchanged.** Their README says "Codex supports Claude plugin marketplaces directly, so this repository does not need Codex-specific sidecar metadata" and gives `codex plugin marketplace add trailofbits/skills`. This is the closest example to your setup. https://raw.githubusercontent.com/trailofbits/skills/main/README.md (high)
8. **Grok Build's terminal tool (`grok`) is the most Claude-compatible.**
   - **Claude support:** the docs say "Grok is fully compatible with Claude Code with zero configuration needed." It reads Claude marketplaces, plugins, skills, MCP servers, agents, hooks, CLAUDE.md and `.claude/rules/`, plus AGENTS.md.
   - **Native paths:** `.grok/skills`, `.grok/plugins`, `.grok/agents` and `.grok/hooks/*.json`.
   - **Hooks:** it also reads hooks from `.claude/settings.json`. Event names match Claude's, and project hooks need trust via `/hooks-trust` before they run.

   https://docs.grok.com/build/features/skills-plugins-marketplaces , https://docs.grok.com/build/features/hooks , https://docs.grok.com/build/features/subagents (high; vendor claim, not tested)
9. **Grok Build's desktop Agents Window (formerly Cursor) is stricter.**
   - **Formats:** it accepts the open root `plugin.json` (skills and MCP only) or `.cursor-plugin/plugin.json`, which adds `rules/`, `agents/`, `commands/` and `hooks/hooks.json`. Multi-plugin repos use `.cursor-plugin/marketplace.json`.
   - **No Claude plugins:** the plugins page never mentions `.claude-plugin`. The open-standard `${PLUGIN_ROOT}` is not expanded; use `${CURSOR_PLUGIN_ROOT}`. `${CLAUDE_PLUGIN_ROOT}` is expanded only in MCP config.
   - **Subagents:** it reads them from `.cursor/agents`, `.claude/agents` and `.grok/agents` as Markdown, with its own frontmatter fields (`readonly`, `is_background`).

   https://docs.grok.com/build/agents-window/reference/plugins , https://docs.grok.com/build/agents-window/subagents (high)
10. **The Cursor → Grok Build rename.** SpaceX completed its $60B Cursor acquisition in August 2026 and renamed Cursor on 2026‐11‐30. cursor.com/docs now permanently redirects (308) to docs.grok.com; I confirmed this directly. My rename sources are news coverage, not the official post. https://www.engadget.com/2331630/cursor-has-been-officially-grok-ified/ , https://tech.yahoo.com/ai/deals/articles/spacex-rebrands-cursor-grok-build-230805066.html (medium-high)
11. **Gemini CLI → Antigravity CLI.** Google's 2026‐05‐19 post says Gemini CLI stops serving AI Pro, Ultra and free users on 2026‐06‐18. Skills, hooks, subagents and extensions carry over, with extensions renamed "plugins", but "there won't be 1:1 feature parity." https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/ (high)
12. **Antigravity plugins**
    - **Manifest:** root `plugin.json`, or `.antigravity-plugin/plugin.json` in multi-platform repos (the latter wins).
    - **Parts:** `skills/`, `agents/&lt;name&gt;.md`, `rules/` (`rules/AGENTS.md` is always on; a repo-root AGENTS.md is ignored), `mcp_config.json`, and `hooks.json` in its own schema with `PreInvocation` and `PostInvocation` events.
    - **No commands:** `commands/` isn't loaded; convert commands to skills.
    - **Open standard:** Agent Plugins 1.0.0 and 1.1.0 are supported. The `$schema` URL triggers detection; CLI v1.5.9+ for 1.0.0, while 1.1.0 is documented only for App v2.39.0+.
    - **Commands:** `agy plugin validate --strict` and `agy plugin install`.

    https://antigravity.google/docs/build-plugins/ (high)
13. **Gemini CLI extensions (legacy, still on paid API keys and enterprise plans).**
    - **Manifest:** `gemini-extension.json` (holds `mcpServers`, `contextFileName`, `settings`).
    - **Parts:** `commands/*.toml` (TOML, not Markdown), `skills/`, `agents/*.md` (preview), and `hooks/hooks.json`.
    - **Hooks:** events have different names (`BeforeTool`, `AfterTool`, `BeforeAgent`, ...), so a Claude hook config needs remapping. Only a `CLAUDE_PROJECT_DIR` alias is provided.
    - **Install:** `gemini extensions install &lt;github-url&gt;`.

    https://geminicli.com/docs/extensions/reference/ , https://geminicli.com/docs/hooks/ (high)
14. **AGENTS.md** is stewarded by the Agentic AI Foundation (Linux Foundation). Its site names Codex, Cursor and Gemini CLI among supporting tools. https://agents.md (high)
15. **PostHog/ai-plugin** ships one repo with `.claude-plugin/`, `.codex-plugin/`, `.cursor-plugin/`, `.antigravity-plugin/`, `.agents/plugins/`, `gemini-extension.json` and several MCP config variants. It gives install commands for `claude`, `codex`, `agy`, `gemini extensions` and `grok plugin install ... --trust`, and runs a daily sync job. https://github.com/PostHog/ai-plugin (high)
16. **wshobson/agents** writes every component once in Claude Code plugin format. Adapters in `tools/adapters/` generate Codex TOML agents, Antigravity plugins, Copilot, OpenCode and Pi outputs, with CI checks (`make generate-all`, `make validate STRICT=1`). Commands become skills where a platform has no commands, and Codex copies are split to fit an 8 KB budget. https://github.com/wshobson/agents (high)
17. **Generator tools**
    - **Rulesync:** generates rules, MCP, commands, subagents, skills and hooks for Claude Code, Codex, Cursor, Grok Build and Antigravity from one `.rulesync/` source. It also has plugin targets for Claude Code, Codex and Antigravity. Gemini CLI is not listed.
    - **Narrower tools:** cc-plugin-to-codex (skips hooks) and plugin-crosswalk (Claude ↔ Codex). I didn't check either.
    - **Advisory plugin:** hiivmind/plugin-portability finds portability gaps and creates missing platform files.

    https://raw.githubusercontent.com/dyoshikawa/rulesync/main/README.md , https://pypi.org/project/cc-plugin-to-codex/ , https://github.com/hiivmind/plugin-portability (medium)

**What I'd do with your toolkit:**

| Part | Write once? | Per-platform work |
|---|---|---|
| Skills | Yes, `skills/*/SKILL.md` | None |
| MCP server code | Yes | Config file differs: `.mcp.json` / `mcp.json` (needs `type`) / `mcp_config.json` / `gemini-extension.json` |
| Hook scripts | Yes | Registration differs; Gemini and Antigravity use different event names. Expect trust prompts everywhere |
| AGENTS.md text | Yes | Antigravity plugins need it at `rules/AGENTS.md`; Claude only reads it when there is no CLAUDE.md |
| Subagents | No | Claude Markdown → Codex TOML; Agents Window and Antigravity Markdown use different frontmatter |
| Commands | No | Become skills for Codex and Antigravity; TOML for Gemini |
| Manifests | No | One per platform; keep one source and generate the rest (Rulesync or a wshobson-style adapter) |

Keep `.claude-plugin/` as the main source: Codex and the Grok terminal tool already read it.

## Open questions
- **Agents Window and Claude plugins:** does the desktop app (formerly Cursor) load `.claude-plugin` plugins or `.claude/skills` when its third-party-imports setting is on? Its plugins page is silent. Testing a local install in `~/.cursor/plugins/local` would settle it.
- **Codex with your hooks and agents:** does Codex run a Claude plugin's `agents/` and `hooks/hooks.json` unchanged? Trail of Bits shows skills work, and the hook environment variables suggest hooks do. Installing your marketplace and checking `/hooks` would settle it.
- **Anthropic and Agent Plugins:** will Claude Code adopt the open spec? Anthropic isn't on the steering committee, and the plugin docs don't mention it. Watch the Claude Code changelog.
- **Grok terminal agent format:** the file format for `.grok/agents/` isn't documented on its subagents page.
- **Antigravity hooks:** how fully does its `hooks.json` schema line up with Claude's PreToolUse blocking semantics? This matters for security guardrails. It needs the full Antigravity hooks reference and a test.
- **Gemini CLI:** is it worth supporting, given it now runs only on paid API keys and enterprise plans? That depends on your users.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>

<details><summary>Researcher 2 (claude-work)</summary>

## Answer
The standard advice is to write things once as SKILL.md, AGENTS.md and MCP, then add thin adapters for each platform. That still holds, but it is less true than it looks, and the risk is highest for a security toolkit.

- **The surface converged on file formats, not on behaviour.** Fields in skill files are silently ignored on some platforms. Hooks have different event names, tool names, block signals and timeout units. Codex and Grok Build only run plugin hooks after you approve them, and they can stop running after an update.
- **The shared plugin standard doesn't help much here.** Agent Plugins 1.0 covers only skills and MCP servers. It leaves out hooks, commands and subagents, and Claude Code doesn't read it.
- **The ground has moved this year.** Gemini CLI was replaced by Antigravity CLI for consumer users on June 18, 2026, so that target is now partly a different product.
- **Shipping one Claude plugin marketplace is more viable than it sounds.** Grok Build reads `.claude-plugin/` files. Codex can install from a Claude marketplace, and Trail of Bits does this. The real cost is checking, on each platform, that your guardrail hooks actually run and block.

## Findings
1. **Agent Plugins 1.0 standardizes only skills and MCP servers.** The spec says hooks, slash commands and subagents "remain too client-specific." Trust, permissions, credentials and a registry are also out of scope.
   - Claude Code isn't a launch client and doesn't read the standard layout. It needs `.claude-plugin/plugin.json` plus `.mcp.json`.
   - A plugin with both layouts can pass `claude plugin validate` and still fail at session start, because Claude Code expands `${CLAUDE_PLUGIN_ROOT}`, not `${PLUGIN_ROOT}`.
   - Sources: https://startdebugging.net/2026/08/agent-plugins-1-0-vs-vendor-specific-plugin-formats/ (secondary, Aug 2026; tested on Claude Code 2.1.197), https://codylindley.github.io/ai-harness-engineering-compatibility-matrix/ (Nov 2026). Confidence: medium-high. I didn't open agent-plugins.org myself.
2. **Cursor doesn't follow the standard's placeholder either.** It uses `${CURSOR_PLUGIN_ROOT}`, and local plugin imports are off by default on Enterprise. Cursor's official docs don't describe reading `.claude-plugin` manifests. One developer reports that cursor-agent loads Claude plugins anyway, but calls this observed, not documented.
   - Sources: https://flaviocopes.com/ai-glossary/plugins/ (Nov 2026), Cody Lindley matrix (above), https://github.com/akunzai/agent-skills/pull/227. Confidence: medium.
3. **Gemini CLI is a moving target.** Google announced on May 19, 2026 that Gemini CLI stops serving Google AI Pro, Ultra and free users on June 18, 2026. Extensions are now "Antigravity plugins."
   - Enterprise, Cloud and paid-API-key users keep Gemini CLI, which stays Apache 2.0 and keeps getting updates.
   - Users in the thread report gaps after the switch, such as MCP servers that show in the UI but aren't available to the agent.
   - The current extension docs carry the replacement notice and list subagents as a preview feature.
   - Sources: https://github.com/google-gemini/gemini-cli/discussions/27274 (primary), https://geminicli.com/docs/extensions/reference/ (primary). Confidence: high.
4. **Hooks are the weakest point for portability, and they fail open (the tool call goes ahead).**
   - Gemini uses `BeforeTool`, not `PreToolUse`, and its own tool names (`run_shell_command`, `mcp_&lt;server&gt;_&lt;tool&gt;`).
   - Gemini reads a top-level `decision`, not `hookSpecificOutput.permissionDecision`. A deny that is valid in Claude's format is therefore treated as allow there.
   - Gemini timeouts are in milliseconds, not seconds. On Codex and Gemini, a hook that times out lets the call proceed. Codex and Gemini ignore `if` filters.
   - The hookparity tool models these differences from the docs; it doesn't run the real agents. Its facts were checked 2026-11-15 against Claude Code 2.1.325, codex-cli 0.169.0 and gemini-cli 0.68.0.
   - Sources: https://github.com/LeeGyeongPil/hookparity, https://okshubh.in/writings/agent-hooks-same-everywhere. Confidence: medium-high.
5. **Codex plugin hooks were ignored until version 0.175 (December 9, 2026).** They now need an `extensions.com.openai.hooks` entry in the manifest. They are trusted by content hash, and any change to the plugin bundle disables them.
   - When that happens the tool call still proceeds, with only a `PreToolUse Failed` message. A plugin update can silently switch off a guard hook.
   - Sources: https://redreamality.com/blog/codex-cli-0-177-config-flag-cloud-removal-plugin-hooks/ (secondary hands-on, Dec 13, 2026). Confidence: medium.
6. **Some reports say Codex hooks only fire for the Bash tool,** not for `apply_patch`, writes or MCP calls. Codex skips prompt-type and agent-type hook handlers, and project hooks need trust.
   - Sources: search summaries of https://codex.danielvaughan.com/2026/03/26/agentic-primitives-codex-claude-gemini/ and the Cody Lindley matrix. Confidence: low-medium. This may be outdated given finding 5.
7. **Many skill frontmatter fields are silently ignored outside Claude.**
   - `disable-model-invocation` is ignored by Codex, Gemini and others, so a "user only" skill can run automatically.
   - `context: fork`, `model` and `effort` work only in Claude. Codex ignores `paths`.
   - Gemini reads only one directory level. Multi-line `description` breaks some older YAML parsers.
   - No single folder reaches every agent. `.agents/skills/` is the most widely read.
   - Sources: https://getknack.ai/blog/skill-md-compatibility-matrix (May 2026; mostly from reading docs, only Claude was tested hands-on). Confidence: medium.
8. **Grok Build is the most Claude-compatible target.** Its official docs accept `.claude-plugin/` manifests and `.claude/plugins/`, and set `CLAUDE_PLUGIN_ROOT`/`CLAUDE_PLUGIN_DATA` as aliases. Its `compat.claude.*` settings default to on.
   - Limits: plugins are off until enabled and need trust (`--trust`). Plugin agents can't declare `mcpServers` or hooks, or use `bypassPermissions`.
   - Claude `managed-settings.json` is only advisory in Grok, which matters for enterprise security controls.
   - The agentcompat matrix says Grok ignores skill `allowed-tools`, `model` and `effort`. It also says Grok doesn't set `CLAUDE_PLUGIN_ROOT`, which contradicts xAI's docs. The matrix is undated.
   - Sources: https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/09-plugins.md (primary), https://github.com/tainguyen091994/agentcompat. Confidence: high for the docs, low for agentcompat.
9. **Grok's hook events differ from Claude's.** Grok fires `StopCancelled` or `StopFailure` instead of `Stop` on Ctrl-C, a declined permission or an API error. Hooks that rely on `Stop` will miss those cases.
   - Source: https://github.com/amirlehmam/wmux/pull/259. Confidence: low-medium (one PR).
10. **Claude Code reads AGENTS.md only as a fallback.** It does so only when there is no CLAUDE.md, from version 2.1.277 (Sep 18, 2026). Some setups, such as Bedrock or telemetry turned off, need 2.1.281.
    - Third parties report it doesn't read `.agents/` or AGENTS.override.md, and that it is behind feature flags.
    - Sources: https://claude.com/changelog/claude-code-reads-agents-md (primary). Confidence: high for the fallback rule, medium for the third-party limits.
11. **Real projects show what "write once" costs.**
    - **wshobson/agents** writes in Claude plugin format and uses generators in `tools/adapters/` for Codex, Cursor, OpenCode, Antigravity, Copilot and Pi. Commands turn into skills or prompt templates. Codex copies split skill bodies to fit an 8 KB budget. Hooks and MCP config are listed only for Claude Code.
    - **trailofbits/skills** (a security toolkit) installs on Codex from its Claude marketplace with `codex plugin marketplace add trailofbits/skills`. It documents nothing for Cursor or Gemini, nor which hooks or agents work on Codex.
    - **DUNE/marketplace** ships Claude Code and Cursor plugins plus an `install.sh` for Codex, Antigravity and other agents.
    - Sources: https://github.com/wshobson/agents, https://raw.githubusercontent.com/trailofbits/skills/main/README.md, https://github.com/DUNE/marketplace. Confidence: high.
12. **Trust prompts break silent installs.** Gemini asks for consent again whenever an update changes hooks, skills or MCP servers, and it starts extensions with only a minimal environment (HOME, PATH and declared settings). Codex and Grok also require trust. A toolkit that depends on shell environment variables or hands-off updates will break.
    - Sources: https://geminicli.com/docs/extensions/reference/ and findings 5 and 8. Confidence: high.

## Open questions
- **Cursor:** does it officially load Claude plugin hooks and agents, or is that undocumented behaviour? Cursor's docs or a test with cursor-agent would settle it.
- **Antigravity CLI:** what are its plugin format, hook event names and `agy plugin import gemini` behaviour? The Google post doesn't mention that command. Antigravity's own docs and a test import would settle it.
- **Codex after 0.175:** which events and tools do hooks fire on now (Bash only, or also `apply_patch` and MCP)? The official Codex hooks docs and changelog would settle it.
- **Grok and `CLAUDE_PLUGIN_ROOT`:** xAI's docs and agentcompat disagree. Running a hook in Grok that prints its environment would settle it.
- **Tooling:** no generator I found translates hooks between platforms in a verified way. hookparity only lints. For security hooks, the reliable check is a test on each platform where a hook must block a known-bad call in a real session.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>

<details><summary>Researcher 3 (claude-work)</summary>

## Answer
In practice, teams write **skills (SKILL.md) and the MCP server config once** and keep a **thin per-platform manifest layer**. The shared part works almost everywhere. Hooks, subagents and slash commands are where things break. Two things changed in 2026 and simplify the plan:
- **Codex and Grok Build both read Claude Code marketplaces and plugins directly.** Your existing Claude marketplace may already work in both, apart from hooks.
- **Gemini CLI has been replaced by Antigravity CLI** for most users, as of June 18, 2026, so a new Gemini extension is a short-lived target.

There is also a vendor-neutral root `plugin.json` standard, "Agent Plugins", that Codex, Cursor and VS Code read. Claude Code still uses `.claude-plugin/`, so real projects ship both. For a security toolkit, plan per-platform work for hooks above all. Event names, payload key casing, trust gating and directory eligibility all differ between platforms.

## Findings
1. **The shared core plus small manifests is the pattern people actually ship.** Redocly's write-up puts one `skills/` folder and one `.mcp.json` in the repo, then adds `.claude-plugin/`, `.codex-plugin/` + `.agents/plugins/marketplace.json`, and `.cursor-plugin/` manifests. Hooks aren't covered. Gotchas they hit:
   - Codex uses `http_headers` where the others use `headers`.
   - In Codex 0.169, a root Agent Plugins manifest takes priority over the others. A mistake there can install the plugin with no MCP server and no error.
   - The version number lives in several files, so they added a CI check that fails when they disagree.
   - Directory review took about 2 weeks for Codex and about 6 weeks for Cursor.
   
   https://dev.to/havronskyi/one-plugin-many-ai-coding-clients-how-we-ship-to-claude-code-codex-and-cursor-48cm — high (practitioner write-up; the year isn't shown, but it mentions Codex 0.169, so it's recent)
2. **Codex reads Claude marketplaces, but plugin hooks are heavily restricted.** Codex accepts `.claude-plugin/marketplace.json` as a legacy-compatible source. Plugin hooks:
   - work only for plugins installed manually in the Codex desktop app;
   - make a plugin ineligible for the public directory;
   - are skipped until the user reviews and trusts them.
   
   Hook commands get `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` for compatibility. The page says nothing about agents or commands as plugin components. https://developers.openai.com/codex/plugins/build.md — high (official)
3. **Trail of Bits' security skills install into Codex straight from the Claude marketplace** (`codex plugin marketplace add trailofbits/skills`). An earlier per-Codex install script is gone. I found no instructions from them for Cursor or Gemini. https://github.com/trailofbits/skills — medium (README seen through search snippets)
4. **Grok Build loads Claude plugins, but plugin hooks fail in practice.** In one issue on Grok 1.0.34, skills and MCP from a Claude plugin loaded, but its `hooks/hooks.json` did not. The reporter suspects trust gating. Other problems:
   - Grok sends camelCase keys (`toolName`, `stopHookActive`), which breaks snake_case scripts.
   - Output from a hook that allows the action is discarded rather than added to context, so SessionStart and UserPromptSubmit context injection does nothing.
   - Grok fires extra Stop events on shutdown.
   
   The fix was a bridge script in `~/.grok/hooks/`. https://github.com/stuinfla/ruvnet-brain/issues/301 — high (detailed issue, Sep–Oct 2026)
5. **xAI's own docs map Claude hook events and tool names, with gaps.**
   - Events: `UserPromptSubmit` → `beforeSubmitPrompt`, and so on. `Notification` and `PermissionRequest` aren't supported.
   - Tools: `Bash` → `Shell`, `Edit` → `Write`. `Glob` isn't supported.
   - Exit code 2 blocks the action. Any other non-zero exit fails open, which matters for security gates.
   - It's controlled by a "Third-Party Imports" toggle that is on by default.
   
   https://docs.grok.com/build/agents-window/reference/third-party-hooks — high (official)
6. **Grok can pick the wrong copy of a plugin.** Grok ranks Claude marketplace clone paths (`~/.claude/plugins/marketplaces/&lt;name&gt;/plugins/*`) above its own installs, and `[plugins].disabled` can't override that. A project that kept a generated, hookless Cursor package under `plugins/` saw Grok load that package instead of the native one. The lesson is to keep per-platform build outputs out of `plugins/`. https://github.com/toolboxmd/marketplace/issues/52 — high (Sep 2026)
7. **Grok skill discovery reads other tools' folders:** `.claude/skills`, `.codex/skills`, `.agents/skills`, `.cursor/skills` and its own `.grok/skills`. https://docs.grok.com/build/agents-window/skills — medium (official page, but I only saw fragments)
8. **Maintainers have turned down native Grok work as unnecessary.** GSD's maintainer called the compatibility layer good enough and native support "pixel-perfect" polish (May 2026, just after Grok Build's beta launch). The repo was archived on 2026-06-26. https://github.com/gsd-build/get-shit-done/issues/3603 — medium
9. **Gemini CLI extensions bundle the most component types, each in its own format:**
   - MCP servers in `gemini-extension.json`
   - commands as TOML files
   - `skills/*/SKILL.md`
   - `agents/*.md` (preview)
   - `hooks/hooks.json`
   - TOML policies, plus `excludeTools`
   
   Install is `gemini extensions install &lt;url&gt;`. The same page says Gemini CLI was replaced by Antigravity CLI on June 18, 2026. https://geminicli.com/docs/extensions/reference/ — high
10. **Google's migration: consumer Gemini CLI stopped on June 18, 2026, and extensions become "Antigravity plugins".** Import is via `agy plugin import gemini`. Google says features won't map 1:1, and Standard/Enterprise Code Assist users keep Gemini CLI. https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/ — high (official); https://antigravity.google/docs/cli/gcli-migration — medium (I didn't fetch it)
11. **Cursor has two plugin formats.** A root `plugin.json` (Agent Plugins format) carries skills and MCP. `.cursor-plugin/plugin.json` adds rules, agents, commands, hooks (`hooks/hooks.json` with events like `beforeShellExecution`) and `.cursor-plugin/marketplace.json`. Every marketplace plugin is reviewed by hand. https://cursor.com/docs/reference/plugins — medium (official docs, seen through search summaries)
12. **The Agent Plugins open spec is now at v1.1.0.** It defines a root `plugin.json`, `skills/`, `mcp.json` and, in 1.1, hooks. Client-specific hook names, tool names and permissions are explicitly out of scope, and vendor-specific settings go in reverse-domain `extensions` namespaces. Codex documents this format as its preferred one. Claude Code still uses `.claude-plugin/`. https://agent-plugins.org/specification — high; https://virtualizationreview.com/articles/2026/08/06/cloud-giants-back-agent-plugins-for-cross-client-ai.aspx — medium (secondary)
13. **Claude Code reads AGENTS.md since v2.1.277 (Sept 18, 2026), but only when there's no CLAUDE.md.** It doesn't read both. Reports say the feature is flag-gated and not yet on Bedrock, Vertex or Foundry. https://claude.com/changelog/claude-code-reads-agents-md — high
14. **Cooklang is a clean multi-platform example.** It ships 14 skills plus one MCP server to Claude Code, Codex, Gemini, Cursor and VS Code:
    - Claude Code: `.claude-plugin/plugin.json` + `marketplace.json`
    - Codex, Cursor and VS Code: a shared root `plugin.json` + `mcp.json`
    - Gemini: `gemini-extension.json` + `GEMINI.md`
    
    A CI check catches drift in the skills. Codex users still need a separate `codex mcp add` step because the plugin can't pass the user's recipe folder path to the server. https://github.com/cooklang/cooklang-skills — high
15. **Generators exist, but none fully covers hooks and subagents.**
    - Rulesync covers rules, MCP, commands, subagents, skills and hooks, with uneven support per tool.
    - Ruler's subagent output is experimental and off by default.
    - AgentSync overwrites the generated tool directories, and its README notes Codex reads agents from TOML files.
    - Compound Engineering's converter has a `--to gemini` option. Community converters turn Claude subagents into Gemini skills and skip hooks with a warning.
    
    https://github.com/dyoshikawa/rulesync, https://github.com/intellectronica/ruler, https://github.com/yelmuratoff/agent_sync, https://socket.dev/npm/package/@​every-env/compound-plugin — medium (READMEs, self-reported)
16. **Codex hooks shipped in stages:** an experimental engine in v0.114 (March 2026), plugin-bundled hooks around v0.128–0.129, and plugin hooks on by default in v0.131. https://codex.danielvaughan.com/2026/05/18/codex-cli-v0131-release-guide-unified-mentions-plugin-marketplace-python-sdk-tui/ — low-medium (secondary blog; version numbers differ between sources)

**What this means for your build:**
- **Write once:** `skills/*/SKILL.md`, MCP server definitions in `.mcp.json`/`mcp.json` (watch field names like `headers` vs `http_headers`), and AGENTS.md.
- **Generate per platform:** manifests and marketplace files, Gemini/Antigravity TOML commands, and agent definitions (Codex TOML; Gemini and Grok markdown).
- **Adapt by hand per platform:** hooks. Normalize key casing, map event and tool names, avoid relying on context injection, and remember that some platforms fail open.

## Open questions
- **How Claude Code subagents and commands load in Codex and Grok via Claude-plugin compatibility.** No source tested this. Settle it by installing the toolkit, then checking `grok inspect --json` and `codex plugin list` for those components.
- **Whether Claude Code reads a root Agent Plugins `plugin.json`.** No evidence either way. Settle it with a test install or the Claude Code plugin docs.
- **Whether Grok's "trust" requirement for plugin hooks is a bug or by design.** The issue reports and the official toggle description conflict, and the issue was closed without an xAI answer.
- **Antigravity plugin format details.** I didn't open Antigravity's own plugin docs, so its hooks, subagents, MCP formats and paths need checking there before you build a Gemini-family target.
- **Codex subagent definitions inside plugins.** Neither the docs I read nor the Codex sources I found say whether plugins can bundle agents. Settle it from the Codex subagents docs page.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>
