// Every source a lesson cites: id → title, address, publisher and the date the page was last opened and checked.
// Lessons cite by id: <Cite id="cc-skills">what the page says, in our words</Cite>.
// Only official sources (see CLAUDE.md, Project rules).

import { LESSON_SOURCES } from "./sources-lessons.js";

// Written by hand: sources with a page title or a note the generator cannot know.
export const MANUAL_SOURCES = {
  "api-migration-2026-10-21": {
    title: "Migrating to API version 2026-10-21",
    url: "https://platform.claude.com/docs/en/api/migration-2026-10-21",
    publisher: "Claude Platform docs",
    checked: "2026-12-15",
  },
  "api-tool-use-fine-grained-tool-streaming": {
    title: "Fine-grained tool streaming",
    url: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming",
    publisher: "Claude Platform docs",
    checked: "2026-12-15",
  },
  "modelcontextprotocol-v2-factory": {
    title: "MCP TypeScript SDK v2 API: createMcpHandler and McpServerFactory",
    url: "https://ts.sdk.modelcontextprotocol.io/v2/api/@modelcontextprotocol/server/server/createMcpHandler.html#mcpserverfactory",
    publisher: "MCP SDK docs",
    checked: "2026-12-15",
  },
  "guide-skills": {
    title: "The Complete Guide to Building Skills for Claude (PDF, January 2026)",
    url: "https://claude.com/resources/guides/the-complete-guide-to-building-skills-for-claude",
    publisher: "Anthropic guide",
    checked: "2026-12-15",
  },
  "guide-agents": {
    title: "Building Effective AI Agents: Architecture Patterns and Implementation Frameworks (PDF)",
    url: "https://claude.com/resources/guides/building-effective-ai-agents",
    publisher: "Anthropic guide",
    checked: "2026-12-15",
  },
  "guide-zero-trust": {
    title: "Zero Trust for AI Agents (PDF)",
    url: "https://claude.com/resources/guides/zero-trust-for-ai-agents",
    publisher: "Anthropic guide",
    checked: "2026-12-15",
  },
  "guide-scaling-coding": {
    title: "Scaling Agentic Coding Across Your Organization (PDF)",
    url: "https://claude.com/resources/guides/scaling-agentic-coding-across-your-organization",
    publisher: "Anthropic guide",
    checked: "2026-12-15",
  },
  "api-get-started": {
    title: "Get started with Claude",
    url: "https://platform.claude.com/docs/en/get-started",
    publisher: "Claude Platform docs",
    checked: "2026-12-15",
  },
  "api-text-editor": {
    title: "Text editor tool",
    url: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool",
    publisher: "Claude Platform docs",
    checked: "2026-12-15",
  },
  "api-authentication": {
    title: "Authentication",
    url: "https://platform.claude.com/docs/en/manage-claude/authentication",
    publisher: "Claude Platform docs",
    checked: "2026-12-15",
  },
  "cc-skills": {
    title: "Extend Claude with skills",
    url: "https://code.claude.com/docs/en/skills",
    publisher: "Claude Code docs",
    checked: "2026-12-15",
  },
  "cc-sub-agents": {
    title: "Create custom subagents",
    url: "https://code.claude.com/docs/en/sub-agents",
    publisher: "Claude Code docs",
    checked: "2026-12-15",
  },
  "cc-context-window": {
    title: "Explore the context window",
    url: "https://code.claude.com/docs/en/context-window",
    publisher: "Claude Code docs",
    checked: "2026-12-15",
  },
  "skills-best-practices": {
    title: "Skill authoring best practices",
    url: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices",
    publisher: "Claude Platform docs",
    checked: "2026-12-15",
  },
  "agent-skills-spec": {
    title: "Agent Skills specification",
    url: "https://agentskills.io/specification",
    publisher: "Agent Skills",
    checked: "2026-12-15",
  },
  "vision-coordinates": {
    title: "Coordinates and bounding boxes",
    url: "https://platform.claude.com/docs/en/build-with-claude/vision-coordinates",
    publisher: "Claude Platform docs",
    checked: "2026-12-15",
  },
  pricing: {
    title: "Pricing",
    url: "https://platform.claude.com/docs/en/about-claude/pricing",
    publisher: "Claude Platform docs",
    checked: "2026-12-15",
  },
  // OpenCode V2 docs, opened on the date below; the context demo's OpenCode version was also run against them.
  "opencode-docs-instructions": {
    title: "OpenCode: Instructions",
    url: "https://opencode.ai/docs/instructions/",
    publisher: "OpenCode docs",
    checked: "2026-12-15",
  },
  "opencode-docs-skills": {
    title: "OpenCode: Skills",
    url: "https://opencode.ai/docs/skills/",
    publisher: "OpenCode docs",
    checked: "2026-12-15",
  },
  "opencode-docs-agents": {
    title: "OpenCode: Agents",
    url: "https://opencode.ai/docs/agents/",
    publisher: "OpenCode docs",
    checked: "2026-12-15",
  },
  "opencode-docs-permissions": {
    title: "OpenCode: Permissions",
    url: "https://opencode.ai/docs/permissions/",
    publisher: "OpenCode docs",
    checked: "2026-12-15",
  },
  "opencode-docs-plugins-server": {
    title: "OpenCode: Plugins, server",
    url: "https://opencode.ai/docs/build/plugins/server/",
    publisher: "OpenCode docs",
    checked: "2026-12-15",
  },
  "opencode-docs-compaction": {
    title: "OpenCode: Compaction",
    url: "https://opencode.ai/docs/compaction/",
    publisher: "OpenCode docs",
    checked: "2026-12-15",
  },
};

// Everything a lesson can cite: the sources listed in lessons (generated) and the hand-written ones above.
export const SOURCES = { ...LESSON_SOURCES, ...MANUAL_SOURCES };

export const sourceById = (id) => SOURCES[id];
