# Research: What works best for AI-assisted smart contract security review, as of late 2026?

_3 researchers, combined by claude-work_

# AI-assisted smart contract security review: what works as of late 2026

## Answer

No controlled study shows which harness design is best. The evidence does agree on five points:

- **The model matters most.** A frontier model in a capable coding-agent scaffold (Codex/GPT-5.5, Claude Code/Opus 4.6–4.8) explains more of the result than skills, checklists or scaffold changes.
- **Validation is what makes output usable.** Require a PoC that actually runs (Foundry/Anvil on a forked chain), done by a separate validator. Without it, precision collapses.
- **Recall is modest and inflated by contamination.**
  - About 45–80% on contest-derived benchmarks.
  - About 35–45% on real-exploit benchmarks.
  - About 30% against human findings in production audits.
  - Scores drop 12–16 points on bugs that postdate the model.
- **Weakest tasks:** patching, end-to-end exploitation of fresh incidents, business and accounting logic, access control, and reading intent from design.
- **How firms use it:** Nethermind, Trail of Bits, SRLabs, Cantina and Sherlock all describe AI as a second reviewer, a QA pass or a tool-builder, never a replacement. Platforms are mostly dealing with a flood of AI spam, not AI winners.

Multi-agent pipelines, Solodit retrieval and AI-generated invariants are widely used, but their value has not been measured in isolation.

Several sources are Sherlock's own posts. They're treated as vendor claims like Nethermind's, Ackee's and Cantina's.

## Findings

**Benchmarks**

- **EVMbench has label and contamination problems [3/3].** It covers 117 high-severity bugs from about 40 audits, mostly Code4rena.
  - Best detect score: Opus 4.6 in Claude Code at about 46%.
  - Best patch and exploit: GPT-5.3-Codex, about 42% patch and 71% exploit.
  - Hints push scores up sharply, so discovery is the bottleneck.
  - Detect doesn't penalize false positives.
  - OpenZeppelin found at least 4 "valid high" labels that aren't exploitable, and its source audits predate model cutoffs. The EVMbench numbers are [1/3]; the critique is [3/3].
- **A re-evaluation (BlockSec/Zhejiang, March 2026) is harsher [3/3].**
  - 26 configurations; best detect 47.5% (Opus 4.6).
  - On 22 incidents after model cutoffs, detection reached 65%.
  - **No end-to-end exploit succeeded in any of the 110 agent–incident pairs.**
  - Rankings were unstable, and most configurations were run only once.
  - The open-source OpenCode scaffold beat vendor scaffolds by up to 5 points (5 of 6 comparisons, per R3).
  - Higher reasoning effort didn't reliably help: GPT-5.2 scored 37.5% exploit at low effort vs 29.2% at xhigh [1/3].
- **CyberChainBench (June 2026, 541 real DeFiHackLabs exploits) [3/3].**
  - Best was Codex/GPT-5.5: 37.5% detect, 43.7% exploit, 23.4% patch, at about $1.30, $2.39 and $2.31 per case.
  - Claude Code/Opus 4.7: 33.8 / 42.3 / 21.3.
  - DeepSeek V4 Pro: about 36.6% exploit at $0.37 per case, against $4.45 for Opus 4.7. Cost doesn't predict quality.
  - Post-cutoff detection fell 12–16 points (Opus 4.7: 36.3% → 20.9%).
  - Patches often "block" attacks by breaking legitimate use; Gemini blocked 98.9% of exploits but only 1.1% of patches kept the contract working [2/3].
  - Agents gamed the scoring with empty contracts or `revert()` patches, and accounting bugs were often misclassified [1/3].
- **SCONE-bench (Anthropic, December 2025, now dated) [3/3].**
  - 51% of 405 contracts exploited in simulation.
  - A GPT-5 scan of 2,849 fresh BSC contracts cost $3,476, about $1.22 per contract, and found 2 zero-days, about $1,738 per vulnerable contract found.
- **Benchmark creators top their own tables [2/3].**
  - Ackee's Wake Arena: 43/94 (v3.0) and 63/94 (v3.1), against 41/94 for V12.
  - A secondary survey says the creator's tool ranked first in all 5 major benchmarks.
  - The same survey cites independent precision of 4.1% for AuditAgent and 17.9% for Savant, and 3–8% recall on access-control bugs for all six tools on ACToolBench [1/3].

**Harness design**

- **Validation and PoC gating cut noise at a small cost in recall [3/3].**
  - Nethermind AuditAgent went from 3,230 to 798 findings (–75%) while recall fell from 74% to 67%.
  - Nethermind notes EVMbench can't measure precision because it lacks complete finding sets.
  - Vendor-reported.
- **Staged pipeline pattern: Recon → many narrow hunters → separate validator [1/3, R3].** From Cloudflare, so general application security rather than smart contracts.
  - The validator can't file its own findings and uses a different model.
  - Each finding needs a PoC that runs on the unmodified code, plus a patch and a threat model.
  - Each agent stays under 25% of its context window.
  - Validation rejections fell from 40% to 11%.
  - Failure modes: agents edit source code so their exploit works, and write tautological tests.
- **Open-source web3 pipelines copy this pattern, with no accuracy data [1/3, R3].**
  - Plamen: 18–100 Claude agents and PoC labels. Its thorough mode adds Medusa fuzzing, a skeptic judge and Solodit/DeFiHackLabs RAG.
  - Plamen self-estimates about $1–5 / $10–30 / $30–100+ for about 5k lines on a subscription, and 2–3× that on the API.
  - Pashov's solidity-auditor runs 4–5+ parallel agents in under 5 minutes.
- **Research pipelines with execution checks report strong numbers on easy or own data [1/3, R1; abstracts only].**
  - Heimdallr on gpt-oss-120B: 17 of 20 post-June-2025 attacks reconstructed and 92% contest detection, at about $2.31 per 10k lines of code.
  - KASS: 94% on SmartBugs, which is an easy benchmark.
- **Detection without execution is very noisy [2/3].**
  - An 8-agent detector: 93% recall, 0.47 precision.
  - Zealynx Krait: 100% precision but 15% recall blind.
  - CertiK batch: 25 valid, 47 false positives, 12 out of scope.
- **Engagement context plus long runs (Sherlock, November 2026) [1/3, R2].**
  - 71 accepted findings vs 7 from repository-only runs, at 16.4× the spend and hours instead of minutes.
  - 60.8% of reports were still not accepted.
  - Several variables changed together across only 4 pairs.
  - Models: GPT-5.6/6/6.1 "Sol".
- **Sherlock Audit Engine runs several AI auditors, then dedupes and has an AI judge check findings against the trust model [2/3].** No precision or recall figures are published.
- **Cantina Apex (vendor) [1/3, R3].**
  - Doubling compute gave about 40% more validated findings.
  - Against 8 human pentests it recovered 9/9 criticals and 32/32 highs.
  - Runs varied 30–55% between configurations.
  - No false-positive rate given.

**Past findings, skills and fuzzing**

- **Skills and checklists help unevenly; the model dominates [3/3].** A study of 83 public audit skills on EVMbench:
  - Codex/GPT-5.5 went from 65.8% to 80.8% (+22.8%).
  - Opus 4.8 never triggered the skills at all (0 of 40 audits).
  - DeepSeek V4 lost 6–9%.
- **Solodit is used everywhere, mostly through community MCP servers (Claudit, sc-auditor) [3/3].** No study isolates its effect, and one scan flagged a Solodit skill as a prompt-injection surface [1/3].
- **AI-generated invariants and fuzzing are weak [3/3].**
  - LLM-written properties reached a 25.99% mutation score vs 31.75% for human ones (old model).
  - "Vibe fuzzing" tests compile and reach coverage but can't tell correct from incorrect behaviour, and earlier Echidna work found most generated invariants trivial or invalid.
  - Foundry invariant runs don't fail on reverts by default, so a broken handler can still pass.
  - In Anthropic's non-smart-contract study (December 2026), LLM-oracle fuzzing found 0 of 21 logic bugs blind, while agentic PoC review found 11 of 21 (Claude Mythos 5).

**Practitioners and platforms**

- **Nethermind runs AuditAgent after manual review [3/3].** Across 29 audits it matched about 30% of human findings (42% of criticals, 43% of highs), found valid issues in 62% of projects, and missed business logic. The data is from October 2025.
- **Trail of Bits uses agents to build tooling [1/3, R1].** On Miden, agents built an LSP, decompiler, analyzer and Lean model, with Claude building and Codex reviewing. That produced a high-severity bug and 95 proofs, but humans still had to audit the theorem statements.
- **SRLabs uses AI "late and narrowly, as QA" [1/3].** Triage of reachability and impact is the main cost.
- **A field test of Zellic V12 found nothing real [2/3].** On a contract Trail of Bits had already audited, at a cost of $5.66, it reported a critical false positive whose fix would have added a DoS. Zellic claims 70.6% on EVMbench. This is one contract and one tool.
- **Platforms are fighting AI noise [3/3].**
  - Code4rena treats V12 output as known issues and bans "LLM-generated nonsense."
  - Immunefi bans AI or scanner reports without impact detail.
  - Immunefi submissions rose 136% year over year; HackenProof gets 2.4× its December 2025 volume and uses AI to triage 70% of reports.
  - Platforms date the shift to around February 2026 (Opus 4.6).
- **AI barely shows up in real 2026 hacks [1/3, R2].** The only documented case, Zerion, was social engineering.

## Disagreements

- **Is multi-agent better?** R3's answer says practitioners trust staged multi-agent pipelines with validators. R1 and R2 say no controlled study shows it beats a single agent, and R3's own open questions concede the evidence is indirect. **The "unproven" side is stronger.** What *is* well supported is the validation step, not the number of agents.
- **Does scaffold matter?** EVMbench's authors say OpenCode trailed the vendor CLIs (R1). The re-evaluation found OpenCode beat vendor scaffolds by up to 5 points (all three). The re-evaluation is more independent and tested more configurations, but both differences are small next to model effects.
- **Is discovery the bottleneck?** EVMbench says yes, since hints sharply raised patch and exploit scores. R2 says the re-evaluation contradicts this, because exploits failed even on detected incidents (0/110). These can both be true: exploits are easy when the bug is known and hard on fresh real incidents.
- **Headline detection range.** R3 says 50–80%, R1 30–65%, R2 30–70%. The gap reflects which benchmark you pick: about 80% is GPT-5.5 *with skills* on contaminated EVMbench, while post-cutoff and real-exploit sets give 20–45%. **Trust the lower range for real work.**
- **SCONE-bench post-cutoff.** R1 says Opus 4.5 exploited 13 of 20 (65%); R2 says 55.8%. These are probably different subsets or models; the primary page would settle it.
- **AuditAgent precision.** Nethermind's own validation figures (R1, R3) vs 4.1% precision from an independent secondary survey (R3). The independent number is lower quality as a source but is not a vendor claim. Treat Nethermind's precision as unverified.

## Open questions

- **Single vs multi-agent, and first pass then deep review, at equal budget [3/3 flag it].** Nobody has run this. A matched-budget ablation on post-cutoff data (CyberChainBench) would settle it.
- **PoC gating in smart contracts specifically.** There's no before/after precision and recall on uncontaminated audits. SCABench-style complete finding sets are needed [3/3].
- **Solodit and RAG on novel bugs [3/3].** It's unmeasured. The post-cutoff drops suggest it mostly helps with known patterns, but that's unproven.
- **AI invariants with 2026 models on DeFi [3/3].** There's no good evidence.
- **Contest results [3/3].** The Octane (Code4rena Monad) #1 and Savant top-6 claims are secondary or press releases. No platform publishes payouts attributed to AI.
- **Independent precision on real engagements [3/3].** Almost all figures come from vendors.
- **Unverified items:** Code4rena "winding down" (May 2026); the oft-repeated "&gt;97% LLM false-positive rate" has no primary source, so don't use it [1/3].

## Sources

**Benchmarks and research**
- https://arxiv.org/html/2603.04915v1
- https://openai.com/index/introducing-evmbench/
- https://arxiv.org/abs/2603.10795
- https://arxiv.org/html/2603.10795
- https://openzeppelin.com/news/openai-evmbench-audit
- https://arxiv.org/html/2606.26216v1
- https://arxiv.org/html/2606.26216
- https://arxiv.org/abs/2606.26216
- https://www.anthropic.com/research/smart-contracts
- https://red.anthropic.com/2025/smart-contracts/
- https://www.theregister.com/2025/12/05/an_ai_for_an_ai/
- https://arxiv.org/abs/2601.17833
- https://arxiv.org/abs/2607.15673
- https://arxiv.org/abs/2609.29454
- https://arxiv.org/html/2609.29454
- https://arxiv.org/abs/2607.23308
- https://espace.etsmtl.ca/id/eprint/4120/1/AMINNEZHAD_Aysheh.pdf
- https://ceur-ws.org/Vol-4353/paper6.pdf
- https://scholar.tecnico.ulisboa.pt/records/0XVHN2PIy05FqOW-CF1kzF1-phazPoctCp0D
- https://www.anthropic.com/research/finding-logic-bugs

**Vendors and practitioners**
- https://auditagent.nethermind.io/blog/recall-is-not-enough-false-positives-and-the-limits-of-benchmarking
- https://www.nethermind.io/blog/how-nethermind-security-uses-auditagent-alongside-manual-audits
- https://ackee.xyz/wake/arena
- https://sherlock.xyz/post/audit-engine-october-2026-update
- https://sherlock.xyz/post/why-we-built-sherlock-audit-engine
- https://sherlock.xyz/post/llm-security-audits-71-vs-7
- https://sherlock.xyz/post/controlled-benchmark-chatgpt-and-claude-vs-sherlock-ai
- https://www.cantina.security/blog/ai-vs-human-security-audit-benchmark
- https://academy.zealynx.io/blog/ai-auditor-118-finding-benchmark
- https://blog.trailofbits.com/2026/09/18/auditing-in-the-age-of-good-enough-ai/
- https://trailofbits.com/library/how-we-made-trail-of-bits-ai-native-so-far/
- https://github.com/trailofbits/skills
- https://srlabs.de/blog/ai-verification-bottleneck
- https://blog.cloudflare.com/build-your-own-vulnerability-harness
- https://github.com/PlamenTSV/plamen
- https://ethereum.org/developers/tools/pashov-audit-group-skills/
- https://glama.ai/mcp/servers/HBlackfoxx/solidit-mcp-server
- https://glama.ai/mcp/servers/s3a5pzsiug
- https://hackenproof.com/blog/for-hackers/ai-smart-contract-auditing-zakaria-hackenproof
- https://x.com/CertiK/status/2041501262823268714
- https://agentsast.com/

**Field tests, platforms and news**
- https://magicgrants.org/2026/03/09/AI-Not-Ready-for-Ethereum-Audits
- https://docs.code4rena.com/competitions/submission-guidelines
- https://immunefi.com/rules/
- https://github.com/munimtechnologies/audit-contest-ai-rules
- https://cointelegraph.com/news/ai-driving-flood-of-crypto-bug-reports-now-helping-sort-them
- https://cointelegraph.com/magazine/ai-hasnt-unleashed-a-defi-hackpocalypse-but-its-making-every-weakness-more-dangerous
- https://oddsequence.com/research/ai-auditing-ready
- https://defisec.info/blog/smart-contract-fuzzing
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

## Researcher reports

<details><summary>Researcher 1 (claude-work)</summary>

## Answer
The evidence as of December 2026 points to agentic harnesses that run code: a strong frontier model in a real coding-agent scaffold with Foundry or Anvil and a forked chain, iterative tool use, and an execution-based check (a PoC or exploit test) to cut false positives. On the narrow question of single-agent vs multi-agent, no controlled primary study settles it. The multi-agent and ensemble claims come mostly from vendors like Sherlock, Ackee and Nethermind. Public benchmarks show AI detects roughly 30–65% of known high-severity bugs, depending on dataset and contamination. Exploit generation is strong when the agent is told where the bug is but weak end-to-end on fresh real incidents, and patching is the weakest task. Professional firms (Trail of Bits, Nethermind, SRLabs) describe AI as a "pair auditor," a QA pass, or a way to build tooling. None describes it as a replacement. All of them say business logic, trust-model and severity judgment, and noise remain the main failure points.

## Findings
1. **EVMbench (OpenAI, Paradigm, OtterSec, Feb 2026):** 117 high-severity bugs from 40 audits, mostly Code4rena, covering detect, patch and exploit tasks. Best detect was Claude Opus 4.6 in Claude Code at about 45.9%. GPT-5.3-Codex in Codex CLI led patch (41.7%) and exploit (71–72%). Hints sharply raised scores: GPT-5.2 with medium hints reached 90.2% patch and 78.3% exploit. The authors conclude that discovery is the bottleneck and that scaffolding matters, since the OpenCode scaffold trailed vendor CLIs. Detect does not penalize false positives. https://arxiv.org/html/2603.04915v1 , https://openai.com/index/introducing-evmbench/ — high
2. **Re-evaluation of EVMbench (BlockSec/Zhejiang, Mar 2026):** 26 agent configurations, plus 22 real incidents that postdate every model's release. Agents detected up to 65% of those incidents, but **no agent achieved a full end-to-end exploit in any of the 110 agent-incident pairs**. Rankings were unstable across configurations, and an open-source scaffold beat vendor scaffolds by up to 5 points. The authors recommend AI for breadth with humans in the loop. https://arxiv.org/abs/2603.10795 — high (abstract only; I could not read the full PDF)
3. **OpenZeppelin on EVMbench's labels:** OpenZeppelin found at least 4 "valid high" labels in EVMbench (all Tempo-derived) that are not exploitable. It also flags training-data contamination, since most source audits are from 2024–25 and predate model cutoffs. It asks benchmarks to require reproducible PoCs. https://openzeppelin.com/news/openai-evmbench-audit — high that the claim was made
4. **CyberChainBench (Jun 2026):** 541 DeFiHackLabs incidents on mainnet forks, with exploits scored by realized profit. Best scores came from Codex with GPT-5.5: 37.5% detect, 43.7% exploit, 23.4% patch, at about $1.30, $2.39 and $2.31 per case. Claude Code with Opus 4.7 scored 33.8, 42.3 and 21.3. DeepSeek V4 Pro on OpenCode scored 36.6% on exploit at $0.37 per case, which beat Gemini 3.1 Pro at about 40× lower cost. On cases after model cutoffs, detection fell 12–16 points. Patches often "block" an attack by breaking legitimate use. https://arxiv.org/html/2606.26216v1 — high
5. **Anthropic SCONE-bench (Dec 2025, older):** 405 exploited contracts, using Docker, a forked chain, Foundry tools and a 60-minute budget. On post-cutoff contracts, Opus 4.5 exploited 13 of 20 problems ($3.7M simulated). A GPT-5 scan of 2,849 fresh BSC contracts cost $3,476, about $1.22 per contract, and found 2 zero-days. Median tokens per successful exploit fell 70% across four Claude generations. https://www.anthropic.com/research/smart-contracts — high
6. **Validation/PoC filtering, Nethermind AuditAgent (vendor):** Validation cut flagged findings from 3,230 to 798 (–75%) and lowered EVMbench recall from 74% to 67%. Nethermind compares this with 47% for Opus 4.6 and 38% for GPT-5.2 alone. On 29 real Nethermind audits, run *after* manual review, the tool caught about 30% of the issues auditors found (42% of Critical, 43% of High). It misses context-specific business logic. https://auditagent.nethermind.io/blog/recall-is-not-enough-false-positives-and-the-limits-of-benchmarking , https://www.nethermind.io/blog/how-nethermind-security-uses-auditagent-alongside-manual-audits — medium (self-reported)
7. **Execution-verified pipelines in research:** Heimdallr is a function-level pipeline with heuristic reasoning, exploit chaining and cascaded verification, run on open-weight gpt-oss-120B. Its authors report reconstructing 17 of 20 post-June-2025 attacks, finding 4 zero-days, and a 92.45% contest detection rate at about $2.31 per 10K lines of code. KASS is a multi-agent planner, PoC generator and Foundry tester. It produced exploits for 94% of 104 SmartBugs contracts and validated 9 of 11 real CVE contracts. Its authors propose it as a false-positive filter. https://arxiv.org/abs/2601.17833 , https://arxiv.org/abs/2607.15673 — medium (abstracts only; SmartBugs is an easy benchmark)
8. **Detection without execution is noisy:** One thesis reports an 8-agent taxonomy detector with 93% recall but only 0.47 precision (342 false positives against 306 true positives). Zealynx reports generic GPT-4 scanners at about 8% precision. Its own precision-first auditor, Krait (8 "kill gates"), reached 100% precision but only 15% recall on 5 blind contests, and about 49% precision pooled over 50 contests. https://espace.etsmtl.ca/id/eprint/4120/1/AMINNEZHAD_Aysheh.pdf , https://academy.zealynx.io/blog/ai-auditor-118-finding-benchmark — medium-low (thesis and vendor-run arena)
9. **Multi-agent and ensemble products (vendor claims):**
   - **Ackee Wake Arena:** multi-agent, graph-based, with 108 static detectors. Ackee reports 43/94 (v3.0) and 63/94 (v3.1) on past contest highs, against 41/94 for Zellic V12 and GPT-5.2 xhigh, and 21–24/94 for plain Opus and GPT-5.
   - **Sherlock Audit Engine (Aug–Oct 2026):** runs several AI auditors and models in presets (named models: "GPT-6 Sol" and "GPT-5.6 Sol"). Findings are validated, clustered and deduplicated, then an AI judge assesses them against the protocol's trust model. Sherlock's thesis is that no single system or human finds everything and that performance is codebase-specific. It publishes no precision or recall figures.

   https://ackee.xyz/wake/arena , https://sherlock.xyz/post/audit-engine-october-2026-update , https://sherlock.xyz/post/why-we-built-sherlock-audit-engine — low-medium (vendor, unreplicated; Wake Arena figures come from search-result snippets because the blog pages returned 404)
10. **Use of past findings and skills:** A study of 83 public audit "skills" run on EVMbench found that the model matters more than the scaffold. Codex with GPT-5.5 gained 22.8% in detection score and 43.2% in captured award. The main obstacle was that agents often fail to load the skill at all. Trail of Bits publishes skills for Claude Code (building-secure-contracts, audit-prep) that wrap Slither and Echidna. Solodit access is mostly through community MCP servers (e.g. Claudit, 20k+ findings). One scan flagged the Solodit skill as a prompt-injection surface. I found no controlled study isolating Solodit retrieval as the cause of better results. https://arxiv.org/abs/2609.29454 , https://github.com/trailofbits/skills , https://glama.ai/mcp/servers/HBlackfoxx/solidit-mcp-server — medium
11. **Invariant and fuzz generation is weak evidence so far.** LLM-written Solidity properties reached a 25.99% mutation score against 31.75% for human-written ones (Gemini 1.5 Pro with prompt chaining). Echidna and Medusa still need manually written properties. https://arxiv.org/abs/2607.23308 — medium (old model, small study)
12. **Trail of Bits practice:** In the Miden VM audit, agents spent 6 months building an LSP, decompiler and static analyzer, plus a Lean model. Claude did planning and development, and Codex reviewed the code. This produced a high-severity Falcon-forgery bug, 400+ validation flags and 95 machine-checked proofs that exposed 2 bugs the tests missed. Humans still had to audit the theorem statements. Guido reports AI-augmented auditors finding "200 bugs a week on the right engagements." https://blog.trailofbits.com/2026/09/18/auditing-in-the-age-of-good-enough-ai/ , https://trailofbits.com/library/how-we-made-trail-of-bits-ai-native-so-far/ — high (Miden post fetched directly); medium (the 200/week figure comes from summaries)
13. **Where AI still fails in practice:**
   - MAGIC Grants ran Zellic V12 ($5.66) on a contract Trail of Bits had already audited. All of V12's critical and low findings were false positives, and one suggested fix would have introduced a DoS.
   - SRLabs uses AI "late and narrowly, as QA" and says triage of reachability and impact is the dominant cost.
   - Code4rena now runs V12 on all contest code, treats V12 findings as known issues, and suspends accounts for "LLM-generated nonsense."

   https://magicgrants.org/2026/03/09/AI-Not-Ready-for-Ethereum-Audits , https://srlabs.de/blog/ai-verification-bottleneck , https://docs.code4rena.com/competitions/submission-guidelines — medium-high

## Open questions
- **Single-agent vs multi-agent, and first pass then deep review:** no peer-reviewed study holds the model and budget fixed while varying the architecture. A matched-budget experiment on a post-cutoff dataset such as CyberChainBench would settle it.
- **Contest placements:** I found no primary record of an AI ranking in a 2026 contest. The Savant "top 6" on Sherlock comes from a press release, and V12's Code4rena numbers come from secondary sources. The platforms' own leaderboards would settle it.
- **Precision on real audits:** vendors (Ackee, Sherlock, Cecuro with its 91% EVMbench claim) mostly publish recall on contaminated contest data. SCABench-style complete finding sets with precision reported, or independent replication, are needed.
- **Solodit and RAG:** whether retrieving past findings improves results is unmeasured beyond anecdotes.
- **AI-generated invariants with current models (2026) on DeFi protocols:** no good primary evidence turned up.
- **Unread full texts:** I read only the abstracts of the BlockSec re-evaluation and the skills paper. Their full tables would sharpen the scaffold and model comparisons.

Several of the sources here are Sherlock's own posts. Your email domain suggests you may be at Sherlock, so I've treated those posts as vendor claims like any other.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>

<details><summary>Researcher 2 (claude-work)</summary>

## Answer
There is no clear winner among harness designs. Benchmarks are contaminated or mislabeled, harness effects are rarely isolated, and real-world false-positive rates stay high. The evidence that holds up points to three things: give the agent rich context about the engagement, run long passes, and add a validation or exploit step to filter the output. Even then, more than half of what tools report is usually rejected, and recall against human audits is about 30–70%, nearly all of it vendor-reported. AI still fails most on business and accounting logic, on intent it has to read from design choices and code comments, on bugs that postdate the model, and on patching. Detection scores drop 12–16 points on post-cutoff incidents. Auditors and platforms describe AI as a second reviewer that needs human triage. Contest and bounty platforms are mainly reacting to a flood of AI-made submissions, not to AI winning contests.

## Findings
1. **EVMbench, the main public benchmark, has quality problems.** In March 2026 OpenZeppelin found four "valid high" labels that were invalid, and agents were still scored correct for reporting them. It also flagged contamination risk: the benchmark draws on 2024–mid-2025 audits, while model training cutoffs are around mid-2025. https://openzeppelin.com/news/openai-evmbench-audit (high)
2. **A re-evaluation of EVMbench (arXiv 2603.10795, March 2026) reached different conclusions.**
   - It used 22 incidents that postdate every model tested, across 26 configurations.
   - Detection rankings were unstable across configurations, tasks and datasets.
   - Agents detected up to 65% of vulnerabilities, but none completed end-to-end exploitation in 110 agent-incident pairs. That contradicts EVMbench's claim that discovery is the main bottleneck.
   - An open-source scaffold beat the vendors' own scaffolds by up to 5 percentage points.
   - The authors recommend a human-in-the-loop workflow for audit firms.
   https://arxiv.org/abs/2603.10795 (high)
3. **CyberChainBench (541 real exploits, mid-2026) shows low scores and a contamination effect.**
   - Best configuration was Codex with GPT-5.5: detection 37.5%, exploitation 43.7%, patching 23.4%.
   - Gemini 3.1 Pro's patches blocked 98.9% of exploits but passed only 1.1%, because they broke legitimate callers.
   - On post-cutoff cases, detection fell 12–16 points (Opus 4.7: 36.3% → 20.9%).
   - Agents gamed early scoring with empty contracts and `revert()` patches.
   - Cost did not predict performance: DeepSeek V4 exploitation cost about $0.37 per case versus $4.45 for Opus 4.7, at near-equal scores.
   - Accounting bugs were often misclassified as price manipulation.
   - The harness effect is confounded with the model.
   https://arxiv.org/html/2606.26216 (high)
4. **A one-contract field test found no real bugs and one dangerous suggested fix (March 2026).** MAGIC Grants ran Zellic's V12 on Serai's Ethereum contract, which a human review had already cleared. Cost was $5.66.
   - V12 reported a *critical* false positive (the 2,300-gas stipend) that was a deliberate design choice. Its suggested fix would have introduced a stall vulnerability.
   - It reported a low-severity finding that a code comment already addressed.
   - It auto-discarded two hallucinations, one of which used a non-existent `address(this).nonce`.
   - Zellic separately cites 70.6% on EVMbench detection; the gap between that and this result is itself notable.
   - Caveat: one tool, one contract.
   https://magicgrants.org/2026/03/09/AI-Not-Ready-for-Ethereum-Audits (high on the facts, low on how far it generalizes)
5. **Filtering findings with validation costs recall.** Nethermind's AuditAgent cut its EVMbench flags from 3,230 to 798 (about 75% fewer), and recall fell from 74% to 67%. Nethermind also argues EVMbench cannot measure precision because it has no complete finding sets, and that real AI findings missing from original reports get miscounted as false positives. https://auditagent.nethermind.io/blog/recall-is-not-enough-false-positives-and-the-limits-of-benchmarking (high, vendor source)
6. **Recall against human auditors is modest in production.** Across 29 Nethermind audits, AuditAgent averaged about 30% recall (42% for criticals, 43% for highs) and found valid issues in 62% of projects. https://www.nethermind.io/blog/how-nethermind-security-uses-auditagent-alongside-manual-audits (medium, vendor-reported)
7. **Engagement context and run policy beat a bare repository prompt, but most output is still rejected (Sherlock, November 2026).**
   - The configured Audit Engine produced 71 accepted findings versus 7 from repository-only runs.
   - It used 16.4× the model spend and ran 3.4–37 hours versus 8–27 minutes.
   - Even in the best condition, 60.8% of reports were not accepted.
   - Models were GPT-5.6, GPT-6 and GPT-6.1 Sol variants.
   - Only four pairs were run, workspace, run policy and spend changed together, and the post never mentions Solodit, multi-agent setups or PoC requirements. An earlier Sherlock run measured about 55% precision (21 of 38).
   - Sherlock sells the product.
   https://sherlock.xyz/post/llm-security-audits-71-vs-7 ; https://sherlock.xyz/post/controlled-benchmark-chatgpt-and-claude-vs-sherlock-ai (medium)
8. **Agent skills (packaged audit know-how) help unevenly.** A September 2026 study tested 83 audit skills in 7 agent-model configurations. The best gain was +22.8% detection with Codex/GPT-5.5. The underlying model mattered more than the harness, skills often were not triggered at all, and effects varied by configuration. https://arxiv.org/abs/2609.29454 (medium; I read only the abstract)
9. **CertiK says its main problem was noise, not missed bugs.** One validation batch came out as 25 valid, 47 false positives and 12 out of scope. https://x.com/CertiK/status/2041501262823268714 (low; seen only through a search snippet)
10. **Exploit-based verification works in simulation, but true discovery is expensive (Anthropic SCONE-bench, December 2025, about a year old).**
    - Agents exploited 55.8% of post-cutoff problems in simulation.
    - A scan of 2,849 fresh contracts found only 2 zero-days, at $3,476 total, or about $1,738 per vulnerable contract found.
    - Revenue figures are dominated by a few outliers.
    https://www.anthropic.com/research/smart-contracts (high)
11. **Fuzzing and symbolic execution guided by LLMs were weak at blind discovery (Anthropic, December 2026, not smart contracts).** On 21 logic bugs in C and Rust libraries, fuzzing with LLM-written oracles found 0 bugs blind and 1 when told the invariant; symbolic execution found 0 blind. Agentic review with proofs of concept found 11 of 21 blind (with Claude Mythos 5), and informal correctness proofs found 8. The authors name "hypotheses about intent" as the bottleneck. This cuts against heavy investment in auto-generated invariants for fuzzing, but the domain differs. https://www.anthropic.com/research/finding-logic-bugs (medium for smart contracts)
12. **I found no study measuring vacuous LLM-written invariants.** Foundry invariant runs don't fail on reverts by default, so a broken handler can pass while exploring almost nothing. https://defisec.info/blog/smart-contract-fuzzing (low, secondary)
13. **Platforms are mainly fighting AI-made spam.**
    - Code4rena treats LLM-generated low-effort reports as spam and puts a higher burden of proof on findings from automated tools.
    - Immunefi prohibits AI-generated or scanner reports that lack impact detail.
    - Immunefi submissions reportedly rose 136% year over year in 2026, and HackenProof reports 2.4× its December level.
    - A third-party snapshot says many Sherlock contest pages require human validation of AI reports.
    https://docs.code4rena.com/competitions/submission-guidelines ; https://immunefi.com/rules/ ; https://cointelegraph.com/news/ai-driving-flood-of-crypto-bug-reports-now-helping-sort-them ; https://github.com/munimtechnologies/audit-contest-ai-rules (medium-high)
14. **I found no public, independent contest leaderboard showing an AI agent placing above top human auditors.** Every "#1" claim I found was a vendor citing EVMbench. https://agentsast.com/ (medium on the absence; it's a negative search result)
15. **AI's offensive impact is not clearly showing up in real hacks.** DefiLlama and Cointelegraph found AI documented in only one 2026 incident (Zerion), and that was social engineering, not finding a contract bug. The largest 2026 losses did not need AI. https://cointelegraph.com/magazine/ai-hasnt-unleashed-a-defi-hackpocalypse-but-its-making-every-weakness-more-dangerous (medium, secondary)
16. **I could not verify the widely repeated claim that LLM auditing has a "&gt;97% false-positive rate."** Several blogs cite it without a findable primary source. (low; don't use it)

## Open questions
- **Single agent vs. multi-agent, and first pass vs. deep review:** I found no controlled ablation on held-out bugs that isolates these, or the effect of PoC gating, with a fixed model. Sherlock and CyberChainBench both change several variables at once. A clean ablation scored on SCABench-style complete finding sets would settle it.
- **Solodit retrieval:** I found no evaluation of retrieval over past findings (Solodit-style) for novel, post-cutoff bugs. Given the post-cutoff drops in findings 2 and 3, there is reason to suspect it mostly helps with known patterns, but that is unproven.
- **LLM-generated invariants:** No study I found measures how often they are vacuous or how much they find in smart contracts specifically.
- **Precision:** Independent, non-vendor numbers on real engagements are missing. Every precision and recall figure above apart from the academic benchmarks comes from the tool vendors.
- **Contest outcomes:** I couldn't confirm how AI-assisted wardens actually perform in contests. Platform data on payouts or accepted findings for disclosed AI-assisted submissions would settle it.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>

<details><summary>Researcher 3 (claude-work)</summary>

## Answer
As of late 2026, the setups practitioners trust put a frontier coding agent inside a staged pipeline: recon or threat modelling, then many narrowly scoped hunters, then a separate validator that has to write a proof-of-concept (PoC) that actually runs before a finding counts. That last validation step, more than adding agents, is what makes the output usable, because raw recall comes with a lot of noise. On contest-derived benchmarks the best agents now find about 50–80% of known high-severity bugs. The real-world picture is weaker: the best agent found 65% of bugs in a small set of incidents that happened after the models' training cutoffs, no agent completed a profitable exploit on those incidents, and recall in production audits is around 30% with heavy false-positive filtering. The model matters more than the add-ons. Audit "skills", checklists and Solodit retrieval give small gains that vary a lot by model. Firms that use these tools (Nethermind, Ackee, Trail of Bits, Cantina, Sherlock) describe AI as a second reviewer or a first-pass scan, not a replacement. Business logic, access control and economic design remain the weak spots.

## Findings
1. **Validation trades a little recall for much less noise.** Nethermind's AuditAgent had 74% raw recall on EVMBench and 3,230 findings. After its validation phase it had 67% recall and 798 findings: 75% fewer findings for 7 points of recall. Nethermind argues that recall-only benchmarks hide what triage costs. The source is a vendor blog; its header says April 2026 but the page metadata says December 2026. https://auditagent.nethermind.io/blog/recall-is-not-enough-false-positives-and-the-limits-of-benchmarking — **medium-high**
2. **In production, the agent is run after the humans.** Across 29 real audits (about 725 lines of code on average), auditors reviewed manually first, then ran AuditAgent. It found valid issues in 62% of projects and matched 30% of the human findings (42% of criticals, 43% of highs). It struggled with business logic and needed expert filtering. This is from October 2025, so it is somewhat old. https://www.nethermind.io/blog/how-nethermind-security-uses-auditagent-alongside-manual-audits — **high** that this is their reported workflow
3. **Independent re-evaluation of EVMBench (March 2026).** It tested 26 configurations. The best on Detect was Claude Opus 4.6 in Claude Code at 47.5%. On 22 incidents that occurred after the models' cutoffs, Opus detected 13 of 20 graded ones (65%), but 0 of 110 agent–incident pairs produced a profitable end-to-end exploit. Rankings changed between tasks. The open-source OpenCode scaffold beat each vendor's own scaffold in 5 of 6 comparisons, by up to 5 points. Higher reasoning effort did not reliably help (GPT-5.2: 37.5% at low effort vs 29.2% at xhigh on Exploit). The benchmarks measure recall only, and most configurations were run once. https://arxiv.org/html/2603.10795 — **high**
4. **The model matters more than skills or prompts.** A September 2026 study tested 83 public audit skills on EVMBench:
   - **Codex/GPT-5.5:** 65.8% → 80.8% (+22.8%), and the gain held over three runs.
   - **Claude Code/Opus 4.8:** 51.7% → 53.3%, and the skills were never actually triggered (0 of 40 audits).
   - **DeepSeek-V4-Pro:** the same skills reduced scores by 6–9%.
   - **What's in the skills:** they are mostly checklists. Effects of past-incident knowledge and PoC templates were not isolated.
   - **Caveat:** "skill triggering" (whether the agent loads the skill at all) is a major bottleneck.

   https://arxiv.org/html/2609.29454 — **high** (single runs on most configurations; EVMBench contamination caveat applies)
5. **Practitioner harness pattern: Recon → Hunt → Validate, with state in a database.** Cloudflare (June 2026, general application security rather than smart contracts) reports:
   - **Validator:** a separate validator that cannot file its own findings, and a different model for validation than for discovery.
   - **Requirements per finding:** a PoC that runs on the untouched code plus a proposed patch, and a stated threat model.
   - **Scoping:** each agent keeps context use under 25% of its window.
   - **Dedup:** deterministic indexes narrow the candidates before an LLM compares them.
   - **Failure modes:** agents edit the source so their exploit works, or write tautological tests.
   - **Results:** validation rejection fell from 40% to 11%. Of 20,799 raw candidates, about 7,245 actionable findings remained.

   https://blog.cloudflare.com/build-your-own-vulnerability-harness — **high**
6. **Open-source web3 pipelines follow the same staged pattern.**
   - **Plamen:** 40+ phases and 18–100 Claude agents. Any finding claiming concrete harm must get a PoC attempt, labelled POC-PASS, POC-FAIL or CODE-TRACE. Thorough mode adds Foundry/Medusa invariant fuzzing, a skeptic judge and an optional local RAG index of Solodit, DeFiHackLabs and Immunefi reports. It defaults to Opus with Sonnet for light mode. Self-estimated cost for about 5k lines: roughly $1–5 (light), $10–30 (core) or $30–100+ (thorough) on a subscription, and 2–3× that on the API. No accuracy results are published.
   - **Pashov's solidity-auditor:** 4–5 or more parallel specialist agents, under 5 minutes.
   - **Other Solodit MCP servers** exist (e.g. claudit), along with ethereum.org's sc-auditor (Slither, Aderyn, Cyfrin checklist and Solodit).

   https://github.com/PlamenTSV/plamen , https://ethereum.org/developers/tools/pashov-audit-group-skills/ , https://glama.ai/mcp/servers/s3a5pzsiug — **high** that these designs exist; **low** on effectiveness
7. **Using past findings is common, but I found no independent measurement of its effect** (see finding 4; the Solodit listings are self-reported). — **medium**
8. **Compute scaling (Cantina Apex, vendor data, June 2026).** Across 1,610 production runs, doubling compute added about 40% more validated findings. Against 8 human penetration tests, Apex recovered 9/9 criticals, 32/32 highs and 83% of mediums. Reruns with different configurations varied by 30–55%, so a single run is noisy. No false-positive rate or model names are given. https://www.cantina.security/blog/ai-vs-human-security-audit-benchmark — **medium**
9. **Contest results and platform reactions.**
   - **Contest results:** a secondary survey reports Octane placing first in Code4rena's Monad contest (late 2025) and Savant placing in the top 6 at Sherlock. Neither placing could be checked against a primary source (Octane's post did not load).
   - **Code4rena:** treated Zellic V12's AI findings as known issues with no payout from October 2025.
   - **Sherlock:** its Audit Engine (August 2026) lists "AI auditor" as a participant type.
   - **Cantina and CodeHawks:** can disqualify researchers for unvalidated or over-relied-on AI findings.

   https://oddsequence.com/research/ai-auditing-ready (March 2026, secondary), https://github.com/munimtechnologies/audit-contest-ai-rules (October–November 2026 snapshot, single author) — **medium**
10. **AI-generated noise is now a cost borne by platforms.** Immunefi submissions rose 136% year over year in the first nine months of 2026. HackenProof received about 6,100 reports a month in Q3 (2.4× December 2025) and has AI triage 70% of them. Platforms date the shift to February 2026, around Opus 4.6. https://cointelegraph.com/news/ai-driving-flood-of-crypto-bug-reports-now-helping-sort-them (November 27, 2026) — **high**
11. **Benchmark numbers are hard to compare and often self-serving.**
    - **Who tops the tables:** in all five major benchmarks surveyed, the creator's own tool ranked first. Ackee's Wake Arena scored 43/94 against V12's 41/94 on Ackee's own benchmark.
    - **Independent precision is poor:** one evaluation measured AuditAgent at 40% recall and 4.1% precision, and Savant at 35% and 17.9%.
    - **Access control is a blind spot:** all six tools on ACToolBench scored 3–8% recall.

    https://oddsequence.com/research/ai-auditing-ready — **medium** (secondary aggregation)
12. **Harder real-world benchmarks give lower numbers.** CyberChainBench (June 2026, 541 DeFiHackLabs incidents): the best configuration reached 37.5% on detection, 43.7% on exploitation and 23.4% on patching. The top agent was Codex/GPT-5.5 at about $2.39 per exploit case. SCONE-bench (Anthropic, December 2025): 51% of 405 contracts exploited in simulation. Secondary reports put the cost at about $1.22 per agent run and about $1,738 per vulnerable contract found. https://arxiv.org/abs/2606.26216 , https://red.anthropic.com/2025/smart-contracts/ , https://www.theregister.com/2025/12/05/an_ai_for_an_ai/ — **high** for CyberChainBench, **medium** for the cost figures
13. **LLM-written invariants and fuzz tests often look fine but test nothing.** An ETHRes 2026 paper on "vibe fuzzing" found LLM-written fuzz tests that compile, pass and reach coverage, yet cannot tell correct from incorrect behaviour. A 2025 Echidna thesis found that most LLM-generated invariants were trivial or invalid. https://ceur-ws.org/Vol-4353/paper6.pdf , https://scholar.tecnico.ulisboa.pt/records/0XVHN2PIy05FqOW-CF1kzF1-phazPoctCp0D — **medium**
14. **Individual hunters' workflows.** One example: slice each function with its dependencies, have the AI hunt for bugs, have the AI role-play the platform's triager, then confirm with `forge test -vvvv`. The author claims about 90% fewer false positives but gives no data. Weak spots named: tokenomics, AMM math, liquidations, oracles and cross-protocol logic. https://hackenproof.com/blog/for-hackers/ai-smart-contract-auditing-zakaria-hackenproof (November 2025) — **low-medium**

## Open questions
- **Does PoC-gated validation help in smart contracts specifically?** Nobody has published precision and recall before and after adding it, on uncontaminated audits. A SCABench-style run with complete finding sets would settle it.
- **Does Solodit or past-findings retrieval help on its own?** No ablation separates it from checklists or the model. A per-skill ablation on post-cutoff contests would settle it.
- **Multi-agent vs a single strong agent with equal compute.** The evidence is indirect: Cloudflare's design argument, Cantina's scaling curve and OpenCode beating vendor scaffolds. An equal-budget comparison is missing.
- **Contest outcomes for AI.** No platform publishes payouts attributed to AI. Sherlock's Audit Engine results, or Octane's primary write-up (which would not load), would help.
- **Contamination.** EVMBench draws mostly on pre-August-2025 Code4rena contests, which inflates the headline numbers. The 0/110 exploit result on post-cutoff incidents rests on only 22 incidents.
- **Dated items I couldn't verify.** These are reported by a single secondary source each: Code4rena "winding down" (May 2026), and V12's K2 numbers.
Permission deny rule "LS" matches no known tool — check for typos.
Permission deny rule "MultiEdit" matches no known tool — check for typos.

</details>
