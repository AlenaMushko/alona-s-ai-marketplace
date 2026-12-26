// The catalogue contract (spec.md, "Shared data contract"). Schema version 1.
export type ComponentType = 'skill' | 'agent' | 'command' | 'hook' | 'mcp';
export type DocRef = { id: string; title: string; path: string; sourceUrl: string; frontmatter?: Record<string, string | string[]>; truncated: boolean };
export type ComponentDeclared = { tools?: string[]; disallowedTools?: string[]; model?: string };
export type Component = { id: string; type: ComponentType; plugin: string; name: string; slug: string; description?: string; doc?: DocRef; declared?: ComponentDeclared };
export type Declared = {
  hooks: { event: string; matcher?: string; type: string; command?: string; args?: string[] }[];
  mcpServers: { name: string; transport: 'stdio' | 'http' | 'sse' | 'unknown'; command?: string; args?: string[]; host?: string; envKeys: string[]; headerKeys: string[] }[];
  notes: string[];
};
export type Plugin = {
  id: string; name: string; displayName?: string; description?: string; version?: string;
  createdAt: string; updatedAt: string;
  author?: { name: string; url?: string };
  license?: string; homepage?: string; repository?: string;
  keywords: string[]; category?: string; tags: string[];
  dependencies: { name: string; version?: string }[];
  install: { command: string };
  /** Only for a plugin in the stable channel. The shell commands return to it, in order; empty when `version` is the stable one. */
  stable?: { version: string; commands: string[] };
  source: { path: string; url: string };
  components: Component[];
  docs: DocRef[]; docsFile: string;
  declared: Declared; hasReadme: boolean; warnings: string[];
};
export type Catalog = {
  schemaVersion: 1;
  build: { commit: string; committedAt: string; repository: string; ref: string };
  marketplace: { name: string; description?: string; owner: { name: string; url?: string }; setupCommand: string; license?: string };
  renames: Record<string, string | null>;
  plugins: Plugin[];
};
export type PluginDocs = { schemaVersion: 1; plugin: string; documents: Record<string, string> };
