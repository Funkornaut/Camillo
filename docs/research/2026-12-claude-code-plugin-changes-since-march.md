# Research: How have Claude Code plugins changed since March 2026?

_1 researchers, combined by claude-work_

## Answer

There was only one researcher, so every finding below is tagged [1/1].

A marketplace last updated in March 2026 mostly still loads today. Claude Code was around v2.1.75–v2.1.89 in March, and the latest changelog read is v2.1.353 (Dec 2026). No feature you use has been removed. What you need to do:

- **Move `commands/` to `skills/`.** Commands still load, but the docs now call them the older format.
- **Remove unsupported keys from plugin agent frontmatter.** Plugin agents ignore `hooks`, `mcpServers`, `permissionMode` and `initialPrompt`.
- **Move top-level `themes` and `monitors` under `experimental`** (around v2.1.129, May 2026; the version comes from a secondhand source).
- **Check newly reserved names.** Names starting `claude-`, `anthropic-` or `cc-plugin-` are now errors, and so are names that look official.
- **Run `claude plugin validate --strict`.** It catches far more problems than it did in March.
- **Be careful adding new manifest fields.** Fields like `engines` and `userConfig.options` stop older clients from loading the plugin.
- **Add `claude plugin eval` (GA v2.1.269, 11 Sep 2026)** if you want behavioural tests. It runs real models and bills your plan or API account.

The biggest practical risk isn't a deprecation. It's plugin hooks that silently don't fire, which has been reported several times without a clear fix.

## Findings

**Skills vs commands**
- Docs: "Commands are the older format, and skills supersede them for new work." Command files take the same frontmatter as skills. "Prefer `skills/` for new plugins." [1/1]
- The skills/commands merge broke things once. In v2.1.89 (31 Mar 2026), `.claude/commands/` files returned `Unknown skill`. A bot said this was fixed in v2.1.91; no Anthropic staff confirmed it. There is still no date for removing `commands/` (issue #37447). [1/1]

**Subagent frontmatter (plugin agents)**
- **Allowed fields:** `name`, `description`, `model`, `effort`, `maxTurns`, `autoCompactWindow`, `tools`, `disallowedTools`, `skills`, `memory`, `background`, `omitClaudeMd`, `isolation` (only `"worktree"`), `color`, `experimental.cacheTtl`. [1/1]
- **Ignored fields:** `permissionMode`, `hooks`, `mcpServers`, `initialPrompt`. [1/1]
- **Parse errors:** if the frontmatter doesn't parse, the agent still loads with every field ignored. [1/1]
- **Names:** agents in subfolders get colon-joined names, e.g. `plugin:review:security`. [1/1]
- The researcher found no version for when this allowlist arrived.

**plugin.json**
- **Unknown fields:**
  - Unknown top-level fields are dropped with a warning.
  - Unknown keys inside `userConfig` options, `channels`, `lspServers` or `monitors` are errors, and the plugin won't load. [1/1]
- **Fields that need newer clients:** [1/1]
  - `engines` needs v2.1.323 or later. Versions v2.0.15–v2.1.75 reject the whole manifest if it's present.
  - `userConfig.options` needs v2.1.271.
  - `network` needs v2.1.328.
  - `mcpServers` pointing at `.mcpb` or `.dxt` bundles needs v2.1.324.
  - Directory-listing fields (`icon`, `supportUrl` and other URLs) cause warnings before v2.1.281, which fails `--strict`.
- **`experimental`:** `themes` and `monitors` now belong under it, and `experimental.evals` is new. The old top-level keys still load but trigger warnings. [1/1]
- **Other new keys:** `displayName`, `defaultEnabled`, `dependencies`, `channels`, `lspServers`, `outputStyles`, `workflows`, `types` (for mods), and a `bin/` directory. [1/1]
- **Path keys:** setting `commands`, `agents`, `outputStyles` or `workflows` *replaces* the default folder, so that folder is no longer scanned. `skills` *adds to* its default folder. [1/1]
- **Root `CLAUDE.md`:** a `CLAUDE.md` at the plugin root is not loaded and now triggers a warning. [1/1]
- **Versioning:** if you set `version` and forget to bump it, users never get updates. Leaving it out uses the commit SHA instead. [1/1]

**marketplace.json**
- **New fields:** [1/1]
  - `renames`: maps an old plugin name to a new one, or to `null` when the plugin is removed. Without it, renaming a published plugin breaks existing installs.
  - `forceRemoveDeletedPlugins`
  - `allowCrossMarketplaceDependenciesOn`
  - `metadata.pluginRoot`
  - `relevance`
- **Reserved names:** names starting `claude-`, `anthropic-` or `cc-plugin-`, and names that look official, are now errors. [1/1]
- **Entry hooks:** an entry's `hooks` must be an inline object. File paths and arrays aren't supported, and `validate` only started warning about this in v2.1.349. [1/1]
- **Anthropic's old marketplace:** `claude-code-plugins` in `anthropics/claude-code` is deprecated and replaced by `claude-plugins-official`. `ralph-wiggum` became `ralph-loop`, and `claude-opus-4-5-migration` was retired. Update any README that tells users to `/plugin marketplace add anthropics/claude-code`. [1/1]

**Hooks**
- **Handler types:** `command`, `prompt`, `agent`, `http` and `mcp_tool`. [1/1]
- **`${user_config.*}` values** need the exec form with `args`; shell-form commands reject them. [1/1]
- **Scope:** plugin hooks fire for the whole session, not only when the plugin's skill is used. [1/1]
- **MCP tool matchers** must use the full name `mcp__plugin_&lt;plugin&gt;_&lt;server&gt;__&lt;tool&gt;`. A matcher on the server name alone never fires. [1/1]
- **Duplicate names:** if two enabled plugins share a name, only one registers its hooks. [1/1]
- **`disableAllHooks`** in user settings overrides project settings since v2.1.353. [1/1]
- **Reliability reports** (mostly user reports, so medium confidence): [1/1]
  - A plugin `PostToolUse` hook was silently dropped on v2.1.133 while the same hook worked from `settings.json`. A bot closed it for inactivity.
  - `CwdChanged` and `FileChanged` hooks didn't fire from plugins (v2.1.153).
  - Hooks in `SKILL.md` frontmatter didn't fire inside plugins (#17688).
  - Recent fixes: `SubagentStop` blocking (v2.1.353) and plugin `InstructionsLoaded` hooks in `-p` mode (v2.1.347).
  - One report of hooks "never running" (v2.1.233) was a misdiagnosis. With a directory-source marketplace, `${CLAUDE_PLUGIN_ROOT}` points at the source tree, not the cache.
  - A reporter's workaround is to duplicate critical hooks in `settings.json`.

**MCP servers in plugins**
- **Naming:** servers are named `plugin:&lt;plugin&gt;:&lt;server&gt;`. [1/1]
- **Validation (since v2.1.281):** `validate` errors on entries that would be dropped and on undeclared `${user_config}` references. It warns on literal credentials and on non-loopback `http://` URLs. [1/1]
- **claude.ai and Cowork:** local stdio servers don't run on claude.ai, and both refuse any plugin with a top-level `bin/`. [1/1]
- **`.mcpb` bug:** `.mcpb` servers failed to start when their manifest omitted `args`, until v2.1.349. [1/1]

**Testing**
- **`claude plugin eval`** (GA v2.1.269, 11 Sep 2026): [1/1]
  - Older builds print "early access", and Anthropic can switch it off on its side ("currently unavailable").
  - It needs git 2.31 or later if git is installed, and it bills your plan or API account.
  - By default it runs each case 3 times, with and without the plugin.
  - Options include `--max-cost-usd`, `--threshold` and mock MCP servers.
- **`claude plugin test`** is a unit-test runner for *mods* (JavaScript hook modules), not for ordinary plugins. [1/1]
- **`validate --json`** needs v2.1.259. [1/1]
- **Recent bugs, so don't treat these tools as ground truth:** [1/1]
  - `eval` used an API key instead of the claude.ai login (fixed v2.1.346).
  - `plugin test` cut off long reports (fixed v2.1.349).
  - `validate --strict` passed `commands`, `outputStyles` or `workflows` files that never actually load (fixed v2.1.353).
  - An invalid `.lsp.json` still passes `validate` today.

**Organisation controls that can override your marketplace**
- `pluginRedirects` (v2.1.352) lets an organisation send users to a vetted copy of your plugin. [1/1]
- `allowManagedPermissionRulesOnly` (v2.1.284) can cancel your skills' `allowed-tools`. [1/1]
- Since v2.1.349, a project's `enabledPlugins` no longer auto-installs when only the project declares the marketplace. [1/1]

## Disagreements

With one researcher there are no conflicting claims, but two points rest on weaker evidence:
- **The `experimental` move (v2.1.129):** the version comes from a docs issue on a third-party mirror, not from the changelog itself.
- **The v2.1.91 fix for the commands/skills break:** this comes from a bot's duplicate-closure, with no maintainer confirmation.

## Open questions

- **Versions not pinned:**
  - when unknown manifest keys switched from rejected to stripped (some time after v2.1.75);
  - when the plugin-agent frontmatter allowlist arrived;
  - the changelog entry for the `experimental` move.
  
  The researcher only read changelog entries v2.1.345–353.
- **Hook events:** the researcher didn't retrieve the event table on the hooks docs page, so it's unknown which events are new since March.
- **Hook reliability:** it's unclear whether the plugin-hook bugs are actually fixed, since several were closed as stale. To check, run `validate --strict` plus an `eval` case that uses a hook writing a marker file.
- **Removal of `commands/`:** there's no announced date. Watch issue #37447.

## Sources

- https://code.claude.com/docs/en/plugins/components
- https://code.claude.com/docs/en/plugins-reference
- https://code.claude.com/docs/en/plugins/anthropic-marketplaces
- https://code.claude.com/docs/en/plugin-evals
- https://code.claude.com/docs/en/plugins/cli-reference
- https://code.claude.com/docs/en/settings-reference#hooks
- https://code.claude.com/docs/en/plugins/org#exempt-plugins-from-managed-only-rules
- https://code.claude.com/docs/en/plugins/publish
- https://code.claude.com/docs/.well-known/search?q=deprecated%20removed%20plugin%20marketplace%20field%20no%20longer%20supported
- https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md
- https://dev.classmethod.jp/en/articles/20260912-cc-updates-v2-1-269/
- https://www.havoptic.com/r/claude-code-2.1.89
- https://github.com/anthropics/claude-code/issues/42073
- https://github.com/anthropics/claude-code/issues/57317
- https://github.com/anthropics/claude-code/issues/86809
- https://claudeissues.com/issue/37447-feature-track-full-deprecation-of-claude-commands-in-favor-of-skills
- https://claudeissues.com/issue/56491-docs-plugin-manifest-docs-still-show-top-level-themes-and-monitors-instead-of-ex
- https://claudeissues.com/issue/63148-bug-plugin-registered-cwdchanged-and-filechanged-hooks-dont-fire-settings-json-w
- https://claudeissues.com/issue/17688-bug-skill-scoped-hooks-defined-in-skill-md-frontmatter-are-not-triggered-within
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

## Researcher reports

<details><summary>Researcher 1 (claude-work)</summary>

## Answer
A March 2026 marketplace mostly still loads today. The real changes are additions, plus a few behaviours that can quietly break a plugin. In March 2026 Claude Code was around v2.1.75–v2.1.89 (v2.1.89 shipped 31 March 2026); the latest changelog I could read is v2.1.353, December 2026. Nothing a March plugin uses appears to have been removed: `commands/` still loads but the docs now call it the older format. Several things have tightened:
- top-level `themes` and `monitors` moved under `experimental` (around v2.1.129, secondhand source);
- plugin agents ignore `hooks`, `mcpServers` and `permissionMode` in their frontmatter;
- `claude plugin validate --strict` now catches many more problems;
- new fields such as `engines` and `options` lock out older clients.

`claude plugin eval` became generally available in v2.1.269 (11 September 2026). It measures whether the plugin changes Claude's behaviour, costs real model usage, and Anthropic can switch it off on its side. The biggest risk is not a deprecation but plugin hooks that don't fire. That has been reported repeatedly, and several of those issues were closed as stale with no fix.

## Findings
1. **Commands are the older format but have not been removed.** The docs say "Commands are the older format, and skills supersede them for new work. ... Keep `commands/` for files you're moving over." Command files take the same frontmatter as skills, and the manifest reference adds "Prefer `skills/` for new plugins." https://code.claude.com/docs/en/plugins/components, https://code.claude.com/docs/en/plugins-reference — high
2. **The skills merge broke things once without warning.** In v2.1.89 (31 March 2026), `.claude/commands/` files returned `Unknown skill` with no migration guidance. A bot closed the report as a duplicate of #41864, which it said was fixed in v2.1.91. No human from Anthropic replied. There is still no public timeline for fully retiring `commands/` (feature request #37447). https://github.com/anthropics/claude-code/issues/42073, https://www.havoptic.com/r/claude-code-2.1.89, https://claudeissues.com/issue/37447-feature-track-full-deprecation-of-claude-commands-in-favor-of-skills — high on the bug; medium on the fix version (it comes from the bot)
3. **Agent frontmatter in plugins has a fixed allowlist.** Plugin agents may use `name`, `description`, `model`, `effort`, `maxTurns`, `autoCompactWindow`, `tools`, `disallowedTools`, `skills`, `memory`, `background`, `omitClaudeMd`, `isolation` (only `"worktree"`), `color` and `experimental.cacheTtl`. They ignore `permissionMode`, `hooks`, `mcpServers` and `initialPrompt`. If the frontmatter doesn't parse, the agent still loads with every field ignored. Agents in subfolders get colon-joined names (`plugin:review:security`). https://code.claude.com/docs/en/plugins/components — high. The docs don't say which version introduced this.
4. **Unknown manifest fields are now stripped, and old clients choke on new ones.** Unknown top-level fields are dropped with a warning. Unknown keys inside `userConfig` options, `channels`, `lspServers` configs or `monitors` entries are errors, and the plugin won't load. Version gates:
   - `engines` needs v2.1.323 or later, and v2.0.15–v2.1.75 reject the whole manifest with `Unrecognized key` if it is present.
   - `userConfig.options` needs v2.1.271; older clients can't load the plugin.
   - `network` needs v2.1.328.
   - The directory-listing fields (`icon`, `supportUrl` and the other URLs) produce `Unknown field` warnings before v2.1.281, which fails `--strict`.
   
   https://code.claude.com/docs/en/plugins-reference — high
5. **`themes` and `monitors` moved under `experimental`**, and `experimental.evals` was added. The top-level keys still load but `validate` warns about them. A docs issue says this happened in v2.1.129 (May 2026); I didn't find the changelog entry itself. https://code.claude.com/docs/en/plugins-reference, https://claudeissues.com/issue/56491-docs-plugin-manifest-docs-still-show-top-level-themes-and-monitors-instead-of-ex — high on the current state, medium on the version
6. **New `plugin.json` keys since March** include `displayName`, `defaultEnabled`, `dependencies`, `channels`, `lspServers`, `outputStyles`, `workflows`, `types` (for mods), a `bin/` directory, and `mcpServers` pointing at `.mcpb`/`.dxt` bundles (needs v2.1.324). Some keys **replace** their default folder: `commands`, `agents`, `outputStyles`, `workflows`. If you set one of those, the default folder is no longer scanned. `skills` adds to its default folder. A `CLAUDE.md` at the plugin root is not loaded and now triggers a warning. https://code.claude.com/docs/en/plugins-reference, https://code.claude.com/docs/en/plugins/components — high
7. **New `marketplace.json` fields:** `renames` (map an old plugin name to a new one, or to `null` when removed), `forceRemoveDeletedPlugins`, `allowCrossMarketplaceDependenciesOn`, `metadata.pluginRoot` and `relevance`. Two restrictions are new:
   - Reserved names are now errors: anything starting `claude-`, `anthropic-` or `cc-plugin-`, and names that look official.
   - An entry's `hooks` can only be an inline object; a file path or array produces "not yet supported in a marketplace entry". `validate` didn't warn about this until v2.1.349.
   
   Renaming a published plugin breaks existing installs unless you add a `renames` entry. https://code.claude.com/docs/.well-known/search?q=deprecated%20removed%20plugin%20marketplace%20field%20no%20longer%20supported, https://code.claude.com/docs/en/plugins-reference — high
8. **Anthropic's own old marketplace is deprecated.** The `claude-code-plugins` marketplace in `anthropics/claude-code` has been replaced by `claude-plugins-official`. `ralph-wiggum` was renamed `ralph-loop`, and `claude-opus-4-5-migration` was retired. Any README that tells users to `/plugin marketplace add anthropics/claude-code` is out of date. https://code.claude.com/docs/en/plugins/anthropic-marketplaces — high
9. **Evals: three different tools now exist.**
   - `claude plugin eval` became generally available in v2.1.269 (11 September 2026). Older builds print "early access", and Anthropic can turn it off on its side ("currently unavailable"). It needs git 2.31 or later if git is installed, and it charges your plan or API bill. By default it runs each case 3 times, with and without the plugin. It supports `--max-cost-usd`, `--threshold` and mock MCP servers.
   - `claude plugin test` is a separate unit-test runner for **mods** (JavaScript hook modules), not for ordinary plugins.
   - `validate --json` needs v2.1.259.
   
   https://code.claude.com/docs/en/plugin-evals, https://code.claude.com/docs/en/plugins/cli-reference, https://dev.classmethod.jp/en/articles/20260912-cc-updates-v2-1-269/ — high
10. **Evals and validation have had recent bugs**, so don't treat them as solid ground truth:
    - `plugin eval` used an API key instead of the claude.ai login (fixed v2.1.346).
    - `plugin test` cut off the end of long reports (fixed v2.1.349).
    - `validate --strict` passed `commands`, `outputStyles` or `workflows` files in `plugin.json` that never actually load (fixed v2.1.353).
    - An invalid `.lsp.json` still passes `validate` today.
    
    https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md, https://code.claude.com/docs/en/plugins/components — high
11. **Plugin hooks are the least reliable part.** Reports include:
    - A `PostToolUse` hook in a plugin silently dropped on v2.1.133 while the same hook worked from `settings.json`. A bot closed it as "not planned" for inactivity, with no maintainer reply.
    - `CwdChanged`/`FileChanged` hooks not firing from plugins (v2.1.153).
    - Hooks in `SKILL.md` frontmatter not firing inside plugins (#17688).
    
    One counterexample: a report of hooks "never running" from a directory-source marketplace (v2.1.233) turned out to be a misdiagnosis. There `${CLAUDE_PLUGIN_ROOT}` points at the source tree, not the cache. Fixes are still landing: `SubagentStop` blocking was fixed in v2.1.353, and plugin `InstructionsLoaded` hooks in `-p` in v2.1.347. A reporter's workaround is to duplicate a critical hook in `settings.json`. https://github.com/anthropics/claude-code/issues/57317, https://github.com/anthropics/claude-code/issues/86809, https://claudeissues.com/issue/63148-bug-plugin-registered-cwdchanged-and-filechanged-hooks-dont-fire-settings-json-w, https://claudeissues.com/issue/17688-bug-skill-scoped-hooks-defined-in-skill-md-frontmatter-are-not-triggered-within — medium (mostly user reports)
12. **Hook handler types and plugin-hook rules.** Handlers can now be `command`, `prompt`, `agent`, `http` and `mcp_tool`. There is also an exec form with `args`, which you need to pass `${user_config.*}` values, because shell-form commands reject them. Other rules:
    - Plugin hooks fire for the whole session, not only when the plugin's skill is used.
    - A matcher for the plugin's own MCP tools must use the full name `mcp__plugin_&lt;plugin&gt;_&lt;server&gt;__&lt;tool&gt;`; a matcher on the server name alone never fires.
    - If two enabled plugins share a name, only one registers its hooks.
    - Since v2.1.353, `disableAllHooks` in user settings overrides a project's settings.
    
    https://code.claude.com/docs/en/settings-reference#hooks, https://code.claude.com/docs/en/plugins/components, CHANGELOG — high
13. **MCP servers in plugins.** Server names are `plugin:&lt;plugin&gt;:&lt;server&gt;`. Since v2.1.281, `validate` checks MCP entries: it errors on entries that would be dropped and on undeclared `${user_config}` references, and warns on literal credentials and on non-loopback `http://` URLs. Local stdio servers do not run on claude.ai, and claude.ai and Cowork refuse any plugin with a top-level `bin/`. Also, `.mcpb` servers failed to start when their manifest omitted `args` until v2.1.349. https://code.claude.com/docs/en/plugins-reference, https://code.claude.com/docs/en/plugins/components — high
14. **Distribution and organisation controls that can override your marketplace:**
    - `pluginRedirects` (v2.1.352) lets an organisation move users to a vetted copy of your plugin.
    - `allowManagedPermissionRulesOnly` (v2.1.284) can cancel your skills' `allowed-tools`.
    - Since v2.1.349, a project's `enabledPlugins` no longer auto-installs when only the project declares the marketplace.
    - If you set `version` and forget to bump it, users never get updates. Omitting it uses the commit SHA instead.
    
    https://code.claude.com/docs/en/plugins/org#exempt-plugins-from-managed-only-rules, https://code.claude.com/docs/en/plugins/publish, CHANGELOG — high

## Open questions
- **Exact versions and dates for several changes.** I couldn't pin down when unknown keys switched from rejected to stripped (some time after v2.1.75), when the plugin-agent frontmatter allowlist arrived, or the exact v2.1.129 `experimental` entry. The full changelog is about 1.7 MB and I only read v2.1.345–353. Searching it for "plugin" or "experimental" would settle these.
- **The complete current list of hook events.** I confirmed the handler types but didn't retrieve the event table, so I can't say which events are new since March. The events table on https://code.claude.com/docs/en/hooks would settle it.
- **Whether the plugin-hook reports are fixed.** Several were bot-closed as stale, not fixed. The practical check is to run `claude plugin validate --strict` and a `claude plugin eval` case on the current build, using a hook that writes a marker file.
- **Whether `commands/` will ever be removed.** Anthropic has published no deprecation date. The thing to watch is a changelog entry or an answer on the deprecation-tracking issue (#37447).
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>
