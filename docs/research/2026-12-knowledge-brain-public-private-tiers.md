# Research: Designing a knowledge "brain" for a security agent toolkit with public and private tiers

_3 researchers, combined by claude-work_

## Answer

All three researchers end up with a similar architecture:

- **Public tier:** markdown files in git, delivered as skills or reference files. A search index can be built from those files, but the files stay the source of truth.
- **Private tier:** a separate store for each client, kept in its own repo or outside git. Serve it through its own process with credentials that cover only that client. Never use one shared server that separates clients with filters or access rules.

Isolation has to come from the setup itself: separate stores, processes and credentials. Telling the model to keep things apart (in CLAUDE.md or tenant metadata) won't hold. Four reasons:
- Embeddings can be turned back into the original text.
- Shared indexes leak statistics between clients.
- Git history keeps files even after they're deleted.
- Real leaks have happened through shared MCP servers, and through sessions that mix untrusted public text with private data.

Whether retrieval actually improves findings isn't settled. Public audit benchmarks are already in model training data. So the only trustworthy test is to run your own agent with and without retrieval on audits dated after the model's training cutoff, or on private holdouts. Count both valid findings and false positives.

## Findings

**Storage and serving**

- **Markdown in git is how public audit knowledge is shipped in practice** [3/3]. Trail of Bits and Pashov both ship skills as markdown. Pashov's skill checks a VERSION file against GitHub to stay current. Vector indexes and knowledge graphs appear mostly in research systems such as Knowdit, LISA, SCALM and ParaVul.
- **Skills load cheaply** [1/3, R1]. Only the name and description load at startup; the body and reference files load when needed. That makes them a good fit for the public tier.
- **Skills often don't get used** [1/3, R2]. In Vercel's evals the agent skipped the skill 56% of the time, which scored the same as having no docs. A compressed docs index kept in AGENTS.md scored 100%. Caveats: the suite was Next.js only and no eval count was given. Community reports also say skill descriptions get cut off when many skills are installed (anecdotal).
- **Grep over files may match or beat vector search for coding agents** [1/3, R2]:
  - Claude Code reportedly dropped its vector index in favour of grep and file reads (secondary write-ups only).
  - A turbopuffer test found semantic search raised file precision from 65% to 87%, but recall was flat; semantic search won 8 tasks and grep won 7.
- **If you do build an index, make it hybrid** [1/3, R1]. Anthropic found that combining contextual embeddings with BM25 keyword search cut retrieval failures from 5.7% to 2.9%, and reranking cut them by 67% in total. This hasn't been tested on audit text.
- **Retrieving irrelevant entries causes false positives** [1/3, R2]. In Vul-RAG, 47.6% of false positives came from irrelevant retrieved knowledge.

**Keeping tiers apart**

- **Use a separate store for each tier and each client, with no shared server process** [3/3].
- **Embeddings are as sensitive as the text they came from** [3/3]. Vec2Text recovered 92% of 32-token inputs exactly. Later attacks also work on commercial embedding models. R1 notes a 2025 reproduction found some results weaker.
- **Shared multi-tenant MCP servers have leaked across clients** [2/3]. A logic bug in Asana's MCP server exposed data across organisations from May 2025 and affected about 1,000 customers.
- **Mixing untrusted public text with private data in one session has led to exfiltration** [2/3]:
  - EchoLeak in Microsoft 365 Copilot (R2).
  - GitHub MCP, where a malicious public issue led an agent to copy private-repo data into a public PR (R3).
  - Slack AI, which searched public and private channels together (R3).

  The general rule: remove at least one of private data, untrusted content, or an outbound channel. Public write-ups count as untrusted input here.
- **Keep the private tier out of the public repo's history and fork network** [3/3]:
  - Commits stay reachable by hash after a fork or repo is deleted (R2, R3).
  - git-crypt can't revoke access, and anyone who can edit `.gitattributes` can switch encryption off (R1).
  - Use a separate repo that has never been forked, and add pre-commit and CI scanning for secrets or planted canary strings (R2).
- **Shared vector databases leak scoring statistics between clients** [1/3, R1]. Qdrant's docs say tenant filtering doesn't isolate IDF (how rare a term is across the store), so one client's documents shift another client's BM25 rankings. They also say the tenant must come from the authenticated identity, never from the request.
- **The MCP spec supplies the auth pieces** [1/3, R1]. Servers are OAuth 2.1 resource servers and must reject tokens not issued for them. The spec recommends least-privilege scopes, and stdio for local servers. Practical mapping: one server instance per engagement.
- **Claude Code memory has scopes that span every project** [1/3, R1]. CLAUDE.md is guidance, not enforcement. These apply across all projects and are where one client's knowledge could reach another's session:
  - `~/.claude/CLAUDE.md`
  - `~/.claude/rules/`
  - `CLAUDE_CODE_PROJECT_DIR_NAME`
  - `autoMemoryDirectory`

  Real enforcement belongs in managed `permissions.deny` and sandbox settings.
- **The model vendor is a possible leak path** [1/3, R2]. On Anthropic's Free, Pro and Max plans, sessions can be used for training if the setting is on. Run private audits on commercial or API accounts, or with training turned off.

**Keeping it current and safe to ingest**

- **Learning automatically opens the door to poisoning** [3/3]:
  - PoisonedRAG got about 90% attack success with 5 planted texts per target question (R1).
  - Attacks on persistent agent memory reached about 50% to 100% success (R2).
  - SpAIware planted instructions in ChatGPT memory through untrusted documents (R3).

  So ingest only from an allowlist, have an operator start ingestion, record where each entry came from, and review before merge rather than committing automatically.
- **None of the researchers found a documented approach to keeping an audit index current or invalidating stale entries** [1/3, R1, from its open questions]. R1 suggests reindexing in order of report date, which also keeps evals free of contamination.

**Measuring whether it helps**

- **Public audit benchmarks are contaminated** [3/3]. OpenZeppelin found EVMbench's Code4rena reports are probably in pretraining data, and at least four of its "high" labels aren't exploitable. If your index holds the benchmark's reports, the eval measures lookup, not reasoning.
- **Most audit RAG systems don't isolate what retrieval adds** [3/3]. LISA, Yu 2024, SmartLLM, SCALM, LLM-BSCVM and ParaVul all bundle retrieval with other components or lack a no-retrieval baseline. Knowdit is disputed (see Disagreements).
- **Gains from retrieval-augmented vulnerability detection don't reproduce well** [1/3, R2]. A September 2026 re-run of six systems found low accuracy (0.51 pairwise) even when retrieval was perfect. R2 read only the abstract.
- **Hints help but retrieval itself is untested** [1/3, R3]. On EVMbench, hints raised GPT-5.2's exploit rate from 62.5% to 76.4%. BlockSec argues agents are "blind, not dumb", but didn't test retrieval. The choice of scaffold alone shifted scores by up to 5 points.
- **The most realistic metric is running the tool after a manual review** [1/3, R3]. Nethermind did this on 29 audits: AuditAgent found valid issues in 62% of projects and had 42–43% recall on critical and high findings (vendor self-report).

**Open-source projects**

- **trailofbits/skills** [3/3]: methodology skills under CC BY-SA. Not a corpus of findings.
- **Solodit MCP servers** [3/3]: marchev/claudit, zerotrust-labs, HBlackfoxx and others. Public tier only, rate-limited, none security-audited.
- **pashov/skills** solidity-auditor [2/3]: attack-vector markdown files.
- **ContractAudit** [1/3, R1]: allowlisted crawler, Qdrant hybrid index, read-only MCP, ingestion run by an operator from the command line. Marked inactive.
- **sc-auditor** [1/3, R1]: allows Solodit search only in later phases ("a corroboration tool, not a discovery tool").
- **Basic Memory** [1/3, R1]: markdown files as the source of truth, with a full-text and vector index and separate projects. Isolation between projects is undocumented.
- **Hound** [1/3, R3]: memory kept per project only. Clients are trivially isolated, but nothing is learned between audits.
- **No open-source project implements a public/private tier split for audit knowledge** [2/3]. R2 says so explicitly. R3 found no firm write-up on how they separate client findings.

## Disagreements

- **Did Knowdit measure what its knowledge graph adds?**
  - R1 says yes: 331 contests, tested on the following 6 months. 21 High and 57 Medium found with the graph versus 5 High and 10 Medium without, about 81% fewer. Adding the graph to another agent raised its High detections from 4 to 10.
  - R3 says no: 270 contests, 14/14 high-severity recall, and no run without the graph.
  - R2 says no clean ablation exists for smart contracts, but doesn't discuss Knowdit.
  - R1 cites `arxiv.org/html/2603.26270` and R3 cites `.../2603.26270v1`. The different contest counts suggest a later revision added the ablation. If so, R1's version is the more current, but it is still an unreviewed preprint with a redacted artifact link. Check the latest version before relying on it.
- **Should the public tier have a vector or hybrid index?**
  - R1 recommends a hybrid BM25-plus-embedding index built from the markdown, based on Anthropic's general retrieval results.
  - R2 argues the coding-agent evidence favours plain files plus grep, or an index file that is always in context.
  - Neither has evidence on audit corpora. R2's evidence is closer to the agent setting, but it's secondary or from a vendor. Treat this as untested and settle it with your own A/B test.
- **Are skills the right delivery format?**
  - R1 and R3 treat skills as the natural fit.
  - R2's Vercel data shows skills often aren't invoked unless something explicitly tells the agent to use them.
  - These are compatible: use skills, but trigger them explicitly or add an index file that is always loaded.
- **How strong is embedding inversion?** R1 notes a 2025 reproduction found it weaker. R2 and R3 cite newer, stronger attacks. All three agree on the conclusion: treat embeddings as raw text.

## Open questions

- Does adding a firm's private findings beat public Solodit data alone? Nobody has measured it. Settle it with an internal ablation on post-cutoff audits scoring recall, precision and severity agreement.
- Can private findings be anonymised and moved to the public tier without revealing the client or an unpublished bug? There's no research on this. A red-team test would settle it: can someone recover the client or the bug from the abstracted entry?
- Markdown or skills versus vector search versus a knowledge graph at a corpus of thousands of findings: no head-to-head comparison exists.
- How do audit firms keep client findings apart today? No public write-ups were found.
- Are the Solodit MCP servers and Basic Memory safe for private sessions, and is ContractAudit maintained? Unaudited.
- What exactly do Anthropic's current commercial and Team/Enterprise terms cover for Claude Code? Check the terms directly.
- Does Knowdit's result reproduce? Its artifact link is redacted.

## Sources

Retrieval and evaluation
- https://arxiv.org/html/2603.26270
- https://arxiv.org/html/2603.26270v1
- https://arxiv.org/html/2509.24698
- https://arxiv.org/abs/2407.14838
- https://arxiv.org/html/2502.13167v1
- https://arxiv.org/html/2510.17919v1
- https://arxiv.org/html/2512.15179v2
- https://github.com/sosol717/LLM-BSCVM
- https://arxiv.org/abs/2609.37669
- https://arxiv.org/html/2406.11147v3
- https://arxiv.org/abs/2603.04915
- https://arxiv.org/html/2603.10795v1
- https://openzeppelin.com/news/openai-evmbench-audit
- https://yajin.org/blog/2026-03-18-ai-smart-contract-audit-reevmbench/
- https://www.nethermind.io/blog/how-nethermind-security-uses-auditagent-alongside-manual-audits
- https://www.anthropic.com/engineering/contextual-retrieval
- https://ai.engineer/talks/zKk7sDMGDEQ-benchmarking-semantic-code-retrieval-on-claude
- https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals
- https://zenn.dev/knowledgesense/articles/d015f1b810c05a

Isolation and attacks
- https://arxiv.org/abs/2310.06816
- https://arxiv.org/abs/2507.07700
- https://arxiv.org/pdf/2611.05716
- https://qdrant.tech/documentation/manage-data/multitenancy/
- https://modelcontextprotocol.io/specification/latest/basic/authorization
- https://modelcontextprotocol.io/specification/draft/basic/security_best_practices
- https://code.claude.com/docs/en/memory
- https://github.com/AGWA/git-crypt
- https://trufflesecurity.com/blog/anyone-can-access-deleted-and-private-repo-data-github
- https://www.theregister.com/2025/06/18/asana_mcp_server_bug/
- https://invariantlabs.ai/blog/mcp-github-vulnerability
- https://arxiv.org/html/2509.10540v1
- https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/
- https://www.usenix.org/conference/usenixsecurity25/presentation/zou-poisonedrag
- https://arxiv.org/abs/2606.04329
- https://arxiv.org/pdf/2412.06090
- https://www.anthropic.com/news/updates-to-our-consumer-terms

Projects and formats
- https://github.com/trailofbits/skills
- https://ethereum.org/developers/tools/pashov-audit-group-skills/
- https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- https://github.com/ArmaghanRazaChaudhary/ContractAudit
- https://github.com/Archethect/sc-auditor
- https://mcpmarket.com/server/claudit
- https://glama.ai/mcp/servers/zerotrust-labs/solodit-mcp
- https://github.com/basicmachines-co/basic-memory
- https://github.com/scabench-org/hound
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

## Researcher reports

<details><summary>Researcher 1 (claude-work)</summary>

## Answer
The primary sources point to a layered design. Keep public knowledge as markdown in git (skills or reference files), with a hybrid BM25-plus-embedding index built from it. Keep each client's private material in its own store, served only through a separately authenticated, read-only MCP server whose tenant comes from the caller's identity. Never let private knowledge into any scope that every project shares. Isolation has to be structural, using separate stores, separate processes and short-lived audience-bound tokens. The model's instructions can't be relied on for it, because embeddings can be inverted back into text, shared BM25 statistics leak across tenants, and CLAUDE.md is guidance, not enforcement. On "does retrieval help", the best primary evidence is Knowdit's ablation: removing its knowledge graph built from past audit reports cut detections by about 81%. Measure your own system the same way: run with and without retrieval, on contests released after both the model's cutoff and the index's build date.

## Findings
1. **Retrieval from past audits can measurably raise findings, in a well-designed ablation.** Knowdit built a graph from 331 Code4rena contests released before GPT-5.4's cutoff (1,226 vulnerability patterns from 3,251 findings, about $4 per contest). It then tested on contests from the following 6 months. The full system found 21 High and 57 Medium issues out of 84, against 5 High and 10 Medium without the graph. Adding the graph to another agent raised its High detections from 4 to 10. Its split ("to avoid data leakage, we split the contests according to the knowledge cutoff date") is a template for your own evaluation. https://arxiv.org/html/2603.26270 (preprint, 2026). **Confidence: medium.** Not peer-reviewed, the test set is small, and the artifact link is redacted.
2. **Other "audit knowledge base" systems report no ablation, so they don't show whether retrieval itself helps.** LISA uses a knowledge base built from Code4rena reports with abstracted, anonymised entries, but compares only against other tools. https://arxiv.org/html/2509.24698. Yu (2024) reports 62.7% guided and 60.7% blind detection with GPT-4 plus RAG, and says retrieval quality dominates results. https://arxiv.org/abs/2407.14838 (older). **Confidence: high** that these papers lack retrieval ablations.
3. **Public benchmarks exist for scoring, but they disagree.** EVMbench (OpenAI, Paradigm, OtterSec) has detect, patch and exploit tasks over about 117 Code4rena vulnerabilities and reports about 45.6% detection recall: https://arxiv.org/abs/2603.04915, https://openai.com/index/introducing-evmbench/. A re-evaluation argues that detection rankings shift under broader testing: https://arxiv.org/html/2603.10795v1. SCONE-bench (Anthropic) scores exploits in simulated dollars over 405 DeFiHackLabs incidents: https://red.anthropic.com/2025/smart-contracts/. **Confidence: high.** Contamination matters here: if your index contains these Code4rena reports, a benchmark built from them measures lookup, not reasoning.
4. **Hybrid retrieval beats embeddings alone, per Anthropic's tests.** Contextual embeddings plus contextual BM25 cut top-20 retrieval failures from 5.7% to 2.9%. Adding reranking brought the cut to 67%. https://www.anthropic.com/engineering/contextual-retrieval (2024). **Confidence: high** for their corpora. It is untested on audit text.
5. **Embeddings must be treated as sensitive as the private text they came from.** Vec2Text recovered 92% of 32-token inputs exactly from their embeddings. A private-tier vector store (or an embedding API call) therefore holds client data. https://arxiv.org/abs/2310.06816 (EMNLP 2023). A 2025 reproduction found some results weaker: https://arxiv.org/abs/2507.07700. **Confidence: high** on the direction, medium on the size of the effect.
6. **Tenant filtering in a shared vector database is the application's job and leaks scoring statistics.** Qdrant's docs say to apply the tenant filter on every query, update and delete, and to take the tenant from the authenticated user, never from the request. They also say payload partitioning "does not isolate IDF"; by default, tenants share shard-wide statistics. Under BM25, one client's term frequencies would shift another client's rankings. https://qdrant.tech/documentation/manage-data/multitenancy/. **Confidence: high.** This supports separate collections or separate instances per client.
7. **The MCP spec gives the access-control pieces for a private-tier server.** Servers act as OAuth 2.1 resource servers, and clients must send RFC 8707 resource indicators: https://modelcontextprotocol.io/specification/latest/basic/authorization. The security best-practices page says servers "MUST NOT accept any tokens that were not explicitly issued for the MCP server" and "MUST NOT treat possession of a state handle as authentication". It recommends binding state server-side to a user ID taken from the verified token, and recommends least-privilege scopes. For local servers, it recommends stdio. https://modelcontextprotocol.io/specification/draft/basic/security_best_practices. **Confidence: high.** Map client to OAuth scope or audience, and run one server instance per engagement.
8. **In Claude Code, CLAUDE.md is guidance, not enforcement, and some scopes span every project.** The docs say that "CLAUDE.md instructions shape Claude's behavior but are not a hard enforcement layer"; enforcement belongs in managed `permissions.deny` and sandbox settings. Auto memory is kept per git repository at `~/.claude/projects/&lt;project&gt;/memory/`. However, `~/.claude/rules/` and `~/.claude/CLAUDE.md` apply to every project. `CLAUDE_CODE_PROJECT_DIR_NAME` makes all repositories launched with that config directory share one memory directory. `autoMemoryDirectory` can be set from any settings scope. https://code.claude.com/docs/en/memory. **Confidence: high.** These are the main ways one client's knowledge could reach another's session: keep client knowledge out of user-level scopes, and give each engagement its own repository or config directory.
9. **Skills suit the public tier: markdown in git, loaded only when needed.** Only the name and description load at startup. The SKILL.md body (best kept under 500 lines) and reference files load on demand. https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills, https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices, https://agentskills.io/. For custom agents, the API memory tool runs on the client side: your handler maps `/memories` to storage you choose, for example one store per client, and must reject paths outside it. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool. **Confidence: high.**
10. **Encryption inside git is a weak boundary for a repo that is also public.** git-crypt's own docs say that git filters "were not designed with encryption in mind", that access cannot be revoked, and that it is unsafe unless the whole repo is protected from tampering. Anyone who can edit `.gitattributes` can switch encryption off. https://github.com/AGWA/git-crypt. age- and SOPS-based tools have the same problems with revocation and history: https://github.com/vlaci/git-agecrypt. **Confidence: high.** Keep private material in separate repositories, not as encrypted files inside the public one.
11. **Ingested reports are an attack surface.** PoisonedRAG reached about 90% attack success by inserting 5 crafted texts per target question into a corpus of millions, and the defences it tested fell short. https://www.usenix.org/conference/usenixsecurity25/presentation/zou-poisonedrag. Ingestion should therefore run from an allowlist, be started by an operator, and keep provenance. **Confidence: high.**
12. **Open-source projects, from closest to your design to furthest:**
    - **ContractAudit** (MIT): crawler limited to an allowlist → LlamaIndex chunks that keep provenance → Qdrant hybrid dense+BM25 → read-only MCP. Ingestion is a CLI step run by an operator, so prompt content can't change the corpus. Marked inactive. https://github.com/ArmaghanRazaChaudhary/ContractAudit, https://glama.ai/mcp/servers/gtr6pfnjxa
    - **sc-auditor**: skill plus 8 MCP tools. Live Solodit `search_findings` is allowed only in the HUNT, ATTACK and VERIFY phases ("Solodit is a corroboration tool, not a discovery tool"). https://github.com/Archethect/sc-auditor
    - **Solodit MCP servers**: marchev/claudit (`search_findings` plus an optional skill), https://mcpmarket.com/server/claudit; zerotrust-labs/solodit-mcp. The public source corpus is `solodit/solodit_content` (markdown, `reports/&lt;firm&gt;/&lt;date&gt;-&lt;protocol&gt;.md`), https://docs.solodit.cyfrin.io/findings-explorer/add-new-findings
    - **Skills as public knowledge in markdown**: trailofbits/skills (CC BY-SA 4.0), https://github.com/trailofbits/skills; pashov/skills `solidity-auditor` (an attack-vectors markdown bundle with a VERSION check), https://ethereum.org/developers/tools/pashov-audit-group-skills/
    - **General markdown-plus-index memory**: Basic Memory (AGPL-3.0) keeps markdown files as the source of truth, with a SQLite or Postgres full-text plus vector index, separate projects, and a read-only mode. https://github.com/basicmachines-co/basic-memory

    **Confidence: medium.** Mostly from READMEs and directory listings; I did not audit the code.

## Open questions
- **Has anyone tested public vs public+private retrieval?** No primary source measures whether adding a firm's private findings helps more than public Solodit data alone. Settling it needs an internal ablation: the same agent, contests after the cutoff, scored on recall, precision and severity agreement.
- **Can abstracted private patterns safely go public?** LISA claims its anonymised entries are safe, but no paper measures re-identification risk. A distinctive pattern can reveal an unpublished bug in a deployed protocol. A red-team test (can the client or bug be recovered from the abstracted entry?) would settle it.
- **How should indexes be kept current and invalidated?** None of the sources describe this for audit corpora. One approach is time-ordered reindexing keyed to report dates; it also keeps evaluations free of contamination.
- **Are the open-source projects maintained and actually isolated?** Unverified. Basic Memory doesn't document guarantees between projects, and ContractAudit is marked inactive. Reading their code would settle both.
- **Does Knowdit's result reproduce?** Its artifact link is redacted. Releasing the artifact, or an independent re-run on a fresh set of contests, would settle it.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>

<details><summary>Researcher 2 (claude-work)</summary>

## Answer
The obvious design (put everything in a vector or hybrid index, serve it over MCP, and keep tiers apart with metadata filters) has weak evidence behind it, and some evidence against it. The strongest coding-agent results come from plain files read by grep or kept in always-loaded context. Skills often aren't triggered unless something tells the agent to use them. Independent re-runs find that the gains reported for retrieval-augmented vulnerability detection don't hold up well. On separation, the real failures came from logic bugs in shared multi-tenant servers (Asana's MCP server), from untrusted text mixing with private text in one context (EchoLeak), from git history that outlives deletion, and from the model vendor's training setting. Weak metadata filters were not the cause. That argues for physically separate stores per tier, and per client, with no shared server process. Measuring whether retrieval helps is itself undermined: public audit reports are already in model training data (the EVMbench contamination dispute). Credible evals have to use findings dated after the model's training cutoff, or private ones.

## Findings
1. **Claude Code dropped its local vector index in favour of agentic search (glob, grep, file reads).** Boris Cherny's reasons, as reported, were simplicity, quality, and avoiding security, privacy, freshness and reliability problems. I couldn't verify his exact wording; these are secondary write-ups. [zenn.dev](https://zenn.dev/knowledgesense/articles/d015f1b810c05a), [vadim-blog](https://vadim-blog.vercel.app/2026/claude-code-no-indexing), [officechai](https://officechai.com/ai/claude-researcher-explains-how-agentic-search-performed-better-than-rag-fo). Confidence: medium.
2. **Adding semantic search to Claude Code was a mixed result, not a clear win.** A turbopuffer engineer's ContextBench test (50 tasks, AI Engineer Europe 2026) found file precision rose from 65% to 87%, but part of that came from a cap on read length. Recall was about the same as grep or slightly lower. Semantic search won 8 tasks and grep won 7. The speaker works for a vector-database vendor, so the bias would favour semantic search, which makes the weak result more telling. Cursor reports gains of 6.5% to 23.5%, but measures a different outcome. https://ai.engineer/talks/zKk7sDMGDEQ-benchmarking-semantic-code-retrieval-on-claude. Confidence: medium.
3. **Skills underperformed in Vercel's evals because the agent often never invoked them.** The agent skipped the skill in 56% of cases, so default skills scored the same as no docs (53%). Skills with explicit instructions reached 79%, and a compressed docs index in AGENTS.md reached 100%. Vercel gives no eval count, the suite is Next.js only, and the post is from January 2026. https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals. Confidence: high that this is what they found; low that it generalises to audit knowledge.
4. **Community reports say skill descriptions are cut off when many skills are installed, and that agents skip files a skill references.** These are anecdotes and GitHub issues, not official documentation. https://dev.to/cdelgado70/skills-and-the-discovery-ceiling-why-your-ai-coding-agent-ignores-most-of-what-you-install-45f9, https://github.com/anthropics/claude-code/issues/14882. Confidence: low to medium.
5. **Gains reported for retrieval-augmented vulnerability detection don't reproduce well.** A September 2026 study re-ran six open-source systems on open-weight models. Even with oracle retrieval, detection stayed low (0.51 pairwise accuracy), and results depended heavily on the model. https://arxiv.org/abs/2609.37669. I read only the abstract. Confidence: medium.
6. **Retrieving irrelevant knowledge causes false positives.** Vul-RAG's own failure analysis traces 10 false positives (47.6%) to retrieved knowledge that wasn't relevant, and 26.3% of misses to vague descriptions in its knowledge base. https://arxiv.org/html/2406.11147v3. Confidence: high.
7. **I found no clean with-versus-without-retrieval comparison for smart-contract auditing.** The smart-contract retrieval papers (Yu 2024, SmartLLM, ParaVul) report retrieval bundled with fine-tuning, or without a no-retrieval baseline on the same model. https://arxiv.org/abs/2407.14838, https://arxiv.org/html/2502.13167v1, https://arxiv.org/html/2510.17919v1. Confidence: medium (this is an absence of evidence).
8. **Public audit reports are already in model training data, which contaminates any eval built on them.** OpenZeppelin's March 2026 audit of EVMbench (whose test cases come from Code4rena reports) found training-data leakage and at least four wrong high-severity labels. BlockSec re-tested on 22 incidents that postdate the models and reached different conclusions. https://openzeppelin.com/news/openai-evmbench-audit, https://www.theblock.co/post/394553/ai-auditing-humans-blocksec-research-openai-paradigm-evmbench-findings. Confidence: high. It follows that a public tier may add less than expected, and that evals should use post-cutoff or private findings.
9. **The Asana incident shows a shared MCP server leaking across tenants through a logic bug.** Asana's MCP server could expose data across organisations from May 1 to June 2025, and was offline June 4 to 17. https://www.theregister.com/2025/06/18/asana_mcp_server_bug/. Confidence: high. This argues for one server process and store per client, not one shared server with access rules.
10. **EchoLeak (CVE-2025-32711) showed untrusted retrieved text pulling private data out of a retrieval-based assistant.** In Microsoft 365 Copilot, an attacker's email that ended up in the retrieved context caused the model to exfiltrate internal data, with no user interaction. Aim Labs say any retrieval-based agent that mixes untrusted input with internal data is exposed. That fits this toolkit exactly: public write-ups are untrusted input, and they would sit in the same session as client code. https://arxiv.org/html/2509.10540v1, https://thehackernews.com/2025/06/zero-click-ai-vulnerability-exposes.html. Confidence: high.
11. **A knowledge store the agent can write to can be poisoned, and the poisoning persists.** 2026 preprints report about 50% average attack success on persistent memory (MPBench), and up to 100% in Trojan Hippo, with existing prompt-injection defences giving only partial coverage. A "learn from material automatically" loop needs write gating and provenance on every entry. https://arxiv.org/abs/2606.04329, https://arxiv.org/html/2605.15338, https://arxiv.org/abs/2607.06595. Confidence: medium (not peer reviewed).
12. **Embeddings are not a safe redacted form of private text.** Vec2Text recovered 92% of short texts, and newer attacks extend to commercial embedding models and need no training. So a "public" index of embeddings computed from private text leaks that text. https://arxiv.org/pdf/2401.12192v4, https://arxiv.org/html/2602.01757, https://arxiv.org/pdf/2611.05716. Confidence: high.
13. **Deleting something from git doesn't remove it from GitHub.** GitHub says commits in deleted forks and repos stay reachable by hash, and calls this expected behaviour. A private file committed to the public repo by mistake can't be fully withdrawn. Keep the private tier in a separate repo (or outside git), and add pre-commit and CI secret or canary scanning. https://trufflesecurity.com/blog/anyone-can-access-deleted-and-private-repo-data-github. Old source (2024). Confidence: high.
14. **The model vendor is a leak path people overlook.** Since Anthropic's consumer terms changed (August and September 2025), chats and Claude Code sessions on Free, Pro and Max accounts can be used for training, and kept for five years, if the toggle is on. Secondary sources say enterprise and API use is excluded. Private audits should run only on commercial or API accounts, or with training turned off. https://www.anthropic.com/news/updates-to-our-consumer-terms, https://techcrunch.com/2025/08/28/anthropic-users-face-a-new-choice-opt-out-or-share-your-data-for-ai-training/. Confidence: high on the change; medium on the scope.
15. **Existing open-source projects:**
    - **trailofbits/skills** is a Claude Code plugin marketplace of procedural skills (CodeQL, Semgrep, variant analysis, audit-context-building), licensed CC BY-SA. It encodes methodology, not a corpus of findings. https://github.com/trailofbits/skills
    - **Solodit MCP servers:** marchev/claudit, zerotrust-labs/solodit-mcp, and HBlackfoxx/solidit-mcp-server query Cyfrin's Solodit through its API. They are public-tier only and have no private-tier design. https://glama.ai/mcp/servers/zerotrust-labs/solodit-mcp, https://mcpmarket.com/server/claudit
    - I found no open-source project that implements a public/private tier split for audit knowledge.

    Confidence: medium (I saw listings, not code).

## Open questions
- **Does retrieving past findings improve real audit findings over a frontier model with no retrieval?** No primary study isolates this for smart contracts. Settling it needs an ablation on audits dated after the model's training cutoff, or on private audits: same model, with and without retrieval, measuring valid high and medium findings and the false-positive rate.
- **Does Vercel's "always-in-context index beats skills" result hold for a corpus of thousands of findings?** That corpus won't fit in context. The test is a compressed index file plus grep over markdown, compared with MCP vector search, on the same eval.
- **What exactly do the commercial and API data terms cover today, including Claude Code on Team or Enterprise?** Check the current Anthropic commercial terms directly.
- **Can a private finding be anonymised and promoted to the public tier without re-identifying the client** (e.g. by protocol-specific names or code shapes)? I found no research on this for audits.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>

<details><summary>Researcher 3 (claude-work)</summary>

## Answer
In practice, security-agent knowledge is shipped as **markdown in git, served as skills**. Trail of Bits and Pashov both work this way, and Solodit's ~49k public findings are reached through community MCP servers. Vector indexes and knowledge graphs show up mostly in research systems (Knowdit, LISA, SCALM, ParaVul). Hound, the most-used open-source research agent, keeps no memory across projects at all. The incident record says how to keep tiers apart:
- Use **separate stores, and give each session credentials for only one client.** In the GitHub MCP and Asana MCP leaks, one connector reached across repos or tenants, and the vendors said the fix has to be architectural, not a filter inside the server.
- **Treat embeddings as raw text**, because they can be inverted back to their text.
- **Don't let private material go through a git repo that ever touches a public fork network.** Commits in a fork network can stay reachable after the fork or repo is deleted.

I found no published ablation that cleanly shows retrieval improving real audit findings. The benchmarks most likely to be used for that test (EVMbench and its re-runs) are contaminated by pretraining data, and their results move a lot with the scaffold. To get a trustworthy signal you need post-cutoff or private-holdout targets, with the agent run with and without retrieval.

## Findings
1. **Skills in markdown are the main public format.** Trail of Bits publishes `trailofbits/skills` as a Claude Code plugin marketplace for audit workflows (audit-context-building, entry-point analysis, smart-contract plugins for several chains). It keeps a "trophy case" of bugs the skills found. https://github.com/trailofbits/skills · https://raw.githubusercontent.com/trailofbits/skills/main/README.md — high (I read the README summary through aggregators, not the repo tree)
2. **Pashov keeps its audit knowledge as plain markdown in git.** The `pashov/skills` solidity-auditor skill loads `attack-vectors/attack-vectors-N.md` files for each sub-agent, plus reference markdown on math precision, access control and economic exploits. It checks a VERSION file against GitHub to stay current. https://skillsmp.com/skills/pashov-skills-solidity-auditor-skill-md · https://ethereum.org/developers/tools/pashov-audit-group-skills/ — medium (third-party mirrors)
3. **The public findings corpus is usually reached live through MCP, not copied.** There are at least four community Solodit MCP servers (zerotrust-labs, prongsdev, HBlackfoxx, LyuboslavLyubenov). They offer filtered search by severity, firm, tag and protocol, need an API key, and are rate-limited (20 requests per 60 s). None of them has a security audit. https://glama.ai/mcp/servers/zerotrust-labs/solodit-mcp · https://lobehub.com/ja/mcp/prongsdev-solodit-mcp · https://mcpservers.org/en/servers/LyuboslavLyubenov/search-solodit-mcp — high
4. **Hound keeps its memory per project only.** Its graphs, beliefs and hypotheses live under `~/.hound/projects/&lt;name&gt;/`, and its README describes no reuse across audits. That makes tier isolation trivial, but nothing is learned between audits. In a five-project ScaBench subset, recall was 31.2% against 8.3% for a baseline. https://github.com/scabench-org/hound · https://arxiv.org/html/2510.09633v1 — high
5. **Knowdit is the most worked-out "learn from public reports" design, but it has no ablation.** It builds a knowledge graph from 270 Code4rena contests (3,904 vulnerabilities, 475 concepts, 579 patterns). It reports 14/14 high-severity recall on its 12-project benchmark and 22 confirmed new findings across 6 production projects. No run without the graph is reported, so the knowledge base's contribution is unmeasured. https://arxiv.org/html/2603.26270v1 · https://tryethernal.com/blog/ai-auditor-knowdit-code4rena — medium
6. **Other research systems with knowledge bases have the same gap.** LISA (built from Code4rena reports, and it admits it struggles with new vectors), SCALM (vector DB, code released), LLM-BSCVM (open source, with "hot-swap" knowledge-base updates) and ParaVul (hybrid dense + BM25) all bundle RAG with other components. None isolates retrieval's effect. https://arxiv.org/html/2509.24698 · https://arxiv.org/html/2512.15179v2 · https://github.com/sosol717/LLM-BSCVM · https://arxiv.org/html/2510.17919v1 — medium
7. **Practitioners say knowledge is the gap, but haven't tested retrieval.** BlockSec re-ran agents on 22 incidents from after the models' cutoffs. Detection reached up to 65%, but 0 of 110 exploit attempts worked. On EVMbench, hints raised GPT-5.2's exploit rate from 62.5% to 76.4%, and to 95.8% with more specific hints. The authors argue agents are "blind, not dumb" and recommend loading historical attack cases, but they didn't test retrieval. Scaffold choice shifted results by up to 5 points and reordered rankings. https://yajin.org/blog/2026-03-18-ai-smart-contract-audit-reevmbench/ · https://arxiv.org/html/2603.10795v1 — high
8. **Contamination breaks the obvious evaluation.** OpenZeppelin found EVMbench's reports likely sit in the models' pretraining data, and that at least four "high" labels aren't exploitable. It recommends findings dated after the cutoff, or undisclosed ones. The same problem applies to a retrieval eval: if the knowledge base holds the benchmark's own reports, the eval leaks the answers. https://www.openzeppelin.com/news/openai-evmbench-audit — high
9. **The most realistic way to measure value is running the tool after manual review.** Nethermind ran AuditAgent after manual review on 29 audits. It found valid issues in 62% of projects, matched about 30% of the humans' findings, and had 42–43% recall on critical and high findings. Nethermind has also posted about false positives limiting what benchmarks can show. https://www.nethermind.io/blog/how-nethermind-security-uses-auditagent-alongside-manual-audits · https://auditagent.nethermind.io/blog/recall-is-not-enough-false-positives-and-the-limits-of-benchmarking — high (vendor self-report)
10. **Postmortem: one connector covering many repos leaked private data.** In the GitHub MCP case, a malicious public issue led an agent to copy private-repo data into a public PR. Invariant says server patches can't fix it and recommends one repo per session plus controls on what data can flow where. A reproduction issue (#844) reportedly got no official reply. This maps directly onto a "client A's session" boundary. https://invariantlabs.ai/blog/mcp-github-vulnerability · https://github.com/github/github-mcp-server/issues/844 — high
11. **Postmortem: a multi-tenant MCP server leaked across tenants.** A logic bug in Asana's MCP server, shipped May 1, 2025, could expose one org's data to other orgs' MCP users. It affected about 1,000 customers and the server was offline June 5–17. That is the failure a shared private index with access rules risks. https://theregister.com/2025/06/18/asana_mcp_server_bug/ · https://upguard.com/blog/asana-discloses-data-exposure-bug-in-mcp-server — high
12. **Postmortem: searching public and private together plus injection caused exfiltration.** Slack AI searched public and private channels together, so an instruction planted in a public channel could pull out private secrets (PromptArmor, Aug 2024; older). Mixing public write-ups and private findings in one retrieval context reproduces this. Willison's rule: cut one of three legs (private data, untrusted content, outbound channel). https://simonwillison.net/2024/Aug/20/data-exfiltration-from-slack-ai/ · https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ — high
13. **Auto-"learning" memory can be poisoned.** SpAIware planted instructions in ChatGPT memory through untrusted documents, leading to persistent exfiltration. OpenAI closed the exfiltration channel, but per Rehberger, arbitrary memory writes stayed possible. So ingesting public write-ups automatically needs review before merge, not auto-commit. https://arxiv.org/pdf/2412.06090 · https://www.schneier.com/blog/archives/2024/10/hacking-chatgpt-by-planting-false-memories-into-its-data.html — medium (2024)
14. **Embeddings leak text.** Vec2Text recovered 92% of 32-token inputs exactly, and later attacks work on commercial embedding models. Noise and quantization help only partly. Don't put private-tier vectors in a shared or hosted index on the theory that they're "just vectors." https://arxiv.org/pdf/2310.06816 · https://arxiv.org/pdf/2611.05716 — high
15. **Git deletion isn't deletion.** Through cross-fork object references, commits in forks, deleted forks and private-then-public repos stay reachable by hash. Truffle found 40 live keys this way, and GitHub calls it documented behavior. So never keep the private tier as a branch or fork of the public repo. Use a separate repo that has never been forked. https://trufflesecurity.com/blog/anyone-can-access-deleted-and-private-repo-data-github — high (2024)

## Open questions
- **Does retrieval actually raise valid findings?** No public study ablates it on post-cutoff targets. What would settle it: the same agent and scaffold, knowledge base on vs off, run on audits dated after the model's cutoff (or private holdouts), scoring valid findings and false positives.
- **How do the firms keep private findings separate?** I found no public write-up from an audit firm (Trail of Bits, OpenZeppelin, Nethermind, Sherlock, Cyfrin) on keeping client findings out of shared agent knowledge. It would take talks or engineering posts from those firms, or asking them directly.
- **Markdown/skills vs vector vs graph at the same corpus size.** No head-to-head comparison exists. Knowdit's graph versus Pashov's flat attack-vector files would be the natural pair to test.
- **Is sanitizing private findings into public patterns safe?** It's unclear whether turning private findings into anonymized public patterns leaks client identity through code or protocol specifics. I found no practitioner guidance.
- **Are the Solodit MCP servers safe for private sessions?** None has a security audit. Their behavior when they handle untrusted content in a private-tier session is untested.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>
