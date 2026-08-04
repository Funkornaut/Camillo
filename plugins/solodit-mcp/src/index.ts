#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import dotenv from "dotenv";
import * as path from "node:path";

// --- Config ---

// Load plugins/solodit-mcp/.env regardless of the cwd Claude Code launches from.
// override: true is required — mcp-servers/solodit.mcp.json declares SOLODIT_API_KEY with
// an empty-string default ("${SOLODIT_API_KEY:-}"), so Claude Code always pre-sets the key
// to "" in this process's env before we get here. dotenv's default (don't override existing
// keys) would treat that "" as already-set and silently skip loading the real value from .env.
// quiet: true is also required — dotenv writes an unsuppressed banner to stdout otherwise,
// which corrupts the MCP stdio JSON-RPC stream.
dotenv.config({ path: path.join(__dirname, "..", ".env"), quiet: true, override: true });

const BASE_URL = "https://solodit.cyfrin.io/api/v1/solodit";
const API_KEY = process.env.SOLODIT_API_KEY ?? "";

if (!API_KEY) {
  console.error(
    "WARNING: SOLODIT_API_KEY not set. All requests will fail with 401. " +
      "Get a key at https://solodit.cyfrin.io → dropdown → API Keys.",
  );
}

// --- API client ---

interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
}

let lastRateLimit: RateLimitInfo | null = null;

async function apiFetch(body: object): Promise<{ data: any; rateLimit: RateLimitInfo }> {
  const res = await fetch(`${BASE_URL}/findings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Cyfrin-API-Key": API_KEY,
    },
    body: JSON.stringify(body),
  });

  const rateLimit: RateLimitInfo = {
    limit: parseInt(res.headers.get("X-RateLimit-Limit") ?? "20", 10),
    remaining: parseInt(res.headers.get("X-RateLimit-Remaining") ?? "-1", 10),
    reset: parseInt(res.headers.get("X-RateLimit-Reset") ?? "0", 10),
  };
  lastRateLimit = rateLimit;

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(`Solodit API ${res.status}: ${err.message ?? res.statusText}`);
  }

  return { data: await res.json(), rateLimit };
}

// Helper to format a finding for output
function formatFinding(f: any) {
  return {
    title: f.title,
    slug: f.slug,
    impact: f.impact,
    content: f.content,
    summary: f.summary ?? null,
    firm: f.firm_name ?? f.auditfirms_auditfirm?.name ?? null,
    protocol: f.protocol_name ?? f.protocols_protocol?.name ?? null,
    protocolCategories: (f.protocols_protocol?.protocols_protocolcategoryscore ?? []).map(
      (c: any) => c.protocols_protocolcategory?.title,
    ),
    tags: (f.issues_issuetagscore ?? []).map((t: any) => t.tags_tag?.title),
    reportDate: f.report_date,
    qualityScore: f.quality_score,
    rarityScore: f.general_score,
    findersCount: f.finders_count,
    finders: (f.issues_issue_finders ?? []).map((i: any) => i.wardens_warden?.handle),
    sourceLink: f.source_link,
    githubLink: f.github_link,
    pdfLink: f.pdf_link,
    contestLink: f.contest_link,
    sponsorName: f.sponsor_name,
  };
}

// Helper to build filters object from tool params
function buildFilters(params: any) {
  const filters: any = {};

  if (params.keywords) filters.keywords = params.keywords;
  if (params.impact) filters.impact = params.impact;
  if (params.firms) filters.firms = params.firms.map((v: string) => ({ value: v }));
  if (params.tags) filters.tags = params.tags.map((v: string) => ({ value: v }));
  if (params.protocol) filters.protocol = params.protocol;
  if (params.protocolCategory)
    filters.protocolCategory = params.protocolCategory.map((v: string) => ({
      value: v,
    }));
  if (params.languages) filters.languages = params.languages.map((v: string) => ({ value: v }));
  if (params.user) filters.user = params.user;
  if (params.minFinders) filters.minFinders = String(params.minFinders);
  if (params.maxFinders) filters.maxFinders = String(params.maxFinders);
  if (params.qualityScore !== undefined) filters.qualityScore = params.qualityScore;
  if (params.rarityScore !== undefined) filters.rarityScore = params.rarityScore;
  if (params.sortField) filters.sortField = params.sortField;
  if (params.sortDirection) filters.sortDirection = params.sortDirection;

  if (params.reportedAfter) {
    filters.reported = { value: "after" };
    filters.reportedAfter = params.reportedAfter;
  } else if (params.reportedWithin) {
    filters.reported = { value: params.reportedWithin };
  }

  return filters;
}

// --- MCP Server ---

const server = new McpServer({
  name: "solodit",
  version: "0.2.0",
});

// Tool: Full-featured search
server.tool(
  "search_findings",
  "Search Solodit's database of smart contract audit findings with granular filters. Returns matching findings with metadata. Use this to find known vulnerabilities by keyword, impact, audit firm, tags, protocol, language, date range, and quality/rarity scores.",
  {
    keywords: z.string().optional().describe("Search in title and content (e.g. 'reentrancy', 'oracle manipulation')"),
    impact: z
      .array(z.enum(["HIGH", "MEDIUM", "LOW", "GAS"]))
      .optional()
      .describe("Filter by impact severity. Defaults to all."),
    firms: z
      .array(z.string())
      .optional()
      .describe(
        "Filter by audit firm names (e.g. ['Cyfrin', 'Sherlock', 'Code4rena', 'Trail of Bits', 'OpenZeppelin', 'Spearbit', 'Pashov Audit Group'])",
      ),
    tags: z
      .array(z.string())
      .optional()
      .describe(
        "Filter by vulnerability tags (e.g. ['Reentrancy', 'Oracle', 'Access Control', 'Flash Loan', 'Price Manipulation', 'DOS', 'Logic Error', 'Front-running'])",
      ),
    protocol: z.string().optional().describe("Filter by protocol name, partial match (e.g. 'Uniswap', 'Aave')"),
    protocolCategory: z
      .array(z.string())
      .optional()
      .describe(
        "Filter by protocol categories (e.g. ['DeFi', 'NFT', 'Lending', 'DEX', 'Staking', 'Bridge', 'Governance', 'Yield Aggregator'])",
      ),
    languages: z
      .array(z.string())
      .optional()
      .describe("Filter by language (e.g. ['Solidity', 'Rust', 'Cairo', 'Vyper', 'Move'])"),
    user: z.string().optional().describe("Filter by finder/auditor handle, partial match"),
    minFinders: z.number().int().optional().describe("Minimum number of auditors who found the issue"),
    maxFinders: z.number().int().optional().describe("Maximum number of auditors who found the issue"),
    qualityScore: z.number().min(0).max(5).optional().describe("Minimum quality score (0-5). Default: 1"),
    rarityScore: z.number().min(0).max(5).optional().describe("Minimum rarity score (0-5). Default: 1"),
    sortField: z.enum(["Recency", "Quality", "Rarity"]).optional().describe("Sort by field. Default: 'Recency'"),
    sortDirection: z.enum(["Desc", "Asc"]).optional().describe("Sort direction. Default: 'Desc'"),
    reportedWithin: z
      .enum(["30", "60", "90", "alltime"])
      .optional()
      .describe("Findings reported within N days. Default: 'alltime'"),
    reportedAfter: z
      .string()
      .optional()
      .describe("Findings reported after this ISO date (YYYY-MM-DD). Overrides reportedWithin."),
    page: z.number().int().min(1).optional().describe("Page number. Default: 1"),
    pageSize: z.number().int().min(1).max(100).optional().describe("Results per page (1-100). Default: 50"),
  },
  async (params) => {
    try {
      const filters = buildFilters(params);
      const { data, rateLimit } = await apiFetch({
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 50,
        filters,
      });

      const results = (data.findings ?? []).map((f: any) => ({
        title: f.title,
        slug: f.slug,
        impact: f.impact,
        firm: f.firm_name ?? f.auditfirms_auditfirm?.name ?? null,
        protocol: f.protocol_name ?? f.protocols_protocol?.name ?? null,
        tags: (f.issues_issuetagscore ?? []).map((t: any) => t.tags_tag?.title),
        summary: f.summary ?? null,
        reportDate: f.report_date,
        qualityScore: f.quality_score,
        findersCount: f.finders_count,
        sourceLink: f.source_link,
      }));

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                metadata: data.metadata,
                rateLimit,
                results,
              },
              null,
              2,
            ),
          },
        ],
      };
    } catch (err: any) {
      return {
        content: [{ type: "text" as const, text: `Error: ${err.message}` }],
        isError: true,
      };
    }
  },
);

// Tool: Get full finding by slug
server.tool(
  "get_finding",
  "Retrieve the full details of a Solodit finding by slug. Returns the complete vulnerability report including full markdown content, impact, audit firm, protocol, tags, finders, and all links. Use after search_findings to read the full report.",
  {
    slug: z.string().describe("The finding slug from search_findings results"),
  },
  async ({ slug }) => {
    try {
      // Search by slug to get full content
      const { data } = await apiFetch({
        page: 1,
        pageSize: 1,
        filters: { keywords: slug },
      });

      const finding = (data.findings ?? []).find((f: any) => f.slug === slug);

      if (!finding) {
        return {
          content: [{ type: "text" as const, text: `No finding found for slug: ${slug}` }],
          isError: true,
        };
      }

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(formatFinding(finding), null, 2),
          },
        ],
      };
    } catch (err: any) {
      return {
        content: [{ type: "text" as const, text: `Error: ${err.message}` }],
        isError: true,
      };
    }
  },
);

// Tool: Find similar known vulnerabilities
server.tool(
  "find_similar_vulnerabilities",
  "Search for known audit findings similar to a described vulnerability pattern. Useful during audits to check if a suspected issue has been found before, understand its real-world impact, and reference prior art. Defaults to HIGH and MEDIUM severity, sorted by relevance.",
  {
    description: z
      .string()
      .describe(
        "Describe the vulnerability pattern (e.g. 'first depositor inflation attack on ERC4626 vault', 'price oracle manipulation via flash loan in lending protocol', 'cross-chain message replay')",
      ),
    impact: z
      .array(z.enum(["HIGH", "MEDIUM", "LOW", "GAS"]))
      .optional()
      .describe("Impact filter. Defaults to ['HIGH', 'MEDIUM']"),
    tags: z.array(z.string()).optional().describe("Additional tag filters to narrow results"),
    protocolCategory: z.array(z.string()).optional().describe("Protocol category filter (e.g. ['DeFi', 'Lending'])"),
    maxResults: z.number().int().min(1).max(100).optional().describe("Max results to return. Default: 10"),
  },
  async ({ description, impact, tags, protocolCategory, maxResults }) => {
    try {
      const filters: any = {
        keywords: description,
        impact: impact ?? ["HIGH", "MEDIUM"],
        sortField: "Quality",
        sortDirection: "Desc",
      };
      if (tags) filters.tags = tags.map((v: string) => ({ value: v }));
      if (protocolCategory)
        filters.protocolCategory = protocolCategory.map((v: string) => ({
          value: v,
        }));

      const { data, rateLimit } = await apiFetch({
        page: 1,
        pageSize: maxResults ?? 10,
        filters,
      });

      const results = (data.findings ?? []).map((f: any) => ({
        title: f.title,
        slug: f.slug,
        impact: f.impact,
        firm: f.firm_name ?? f.auditfirms_auditfirm?.name ?? null,
        protocol: f.protocol_name ?? f.protocols_protocol?.name ?? null,
        tags: (f.issues_issuetagscore ?? []).map((t: any) => t.tags_tag?.title),
        summary: f.summary ?? null,
        reportDate: f.report_date,
        qualityScore: f.quality_score,
        sourceLink: f.source_link,
      }));

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                query: description,
                totalMatches: data.metadata?.totalResults ?? results.length,
                rateLimit,
                results,
              },
              null,
              2,
            ),
          },
        ],
      };
    } catch (err: any) {
      return {
        content: [{ type: "text" as const, text: `Error: ${err.message}` }],
        isError: true,
      };
    }
  },
);

// Tool: Check rate limit status
server.tool(
  "check_rate_limit",
  "Check the current Solodit API rate limit status. Useful before making multiple requests to avoid hitting the 20 req/60s limit.",
  {},
  async () => {
    if (!lastRateLimit) {
      return {
        content: [
          {
            type: "text" as const,
            text: "No requests made yet. Rate limit is 20 requests per 60-second window.",
          },
        ],
      };
    }

    const resetDate = new Date(lastRateLimit.reset * 1000);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              limit: lastRateLimit.limit,
              remaining: lastRateLimit.remaining,
              resetsAt: resetDate.toISOString(),
              resetsInSeconds: Math.max(0, Math.ceil((lastRateLimit.reset * 1000 - Date.now()) / 1000)),
            },
            null,
            2,
          ),
        },
      ],
    };
  },
);

// --- Start ---

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Solodit MCP server v0.2.0 running on stdio (official API v1)");
}

main().catch(console.error);
