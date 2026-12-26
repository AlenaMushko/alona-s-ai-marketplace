import { BRAND } from './config.ts';

// Every static UI string of the site, accessibility labels included (search-cards/AC-26). Components hold no text of
// their own; `tests/build/i18n.test.ts` enforces it. Catalogue content (names, descriptions, Markdown) is data and never
// belongs here. A string with a variable part is a function, so the compiler checks its arguments.
const COPIED = 'Copied';
const LOADING_DOCUMENT = 'Loading document…';
const PREREQUISITES = 'Prerequisites';
const DECLARED = 'Declared by this plugin';
const serverAnswered = (status: number) => `The server answered ${status}.`;

export const t = {
  /** For Intl formatters and the `lang` of the page. */
  locale: 'en-US',

  page: {
    title: (name: string) => `${name} · ${BRAND}`,
    description: `${BRAND}: browse and search Claude Code plugins, skills, agents, commands, hooks and MCP servers, and copy the install command.`,
    noscript: `${BRAND} needs JavaScript to browse and search the catalogue. The plugins are described in the`,
    noscriptLink: 'repository README',
    skipToContent: 'Skip to content',
  },

  header: {
    toLight: 'Switch to light theme',
    toDark: 'Switch to dark theme',
    setupGuide: 'Setup guide',
    setupTitle: 'Add the marketplace',
    setupText: 'Do this once, then install any plugin from the catalogue.',
  },

  footer: { repository: 'GitHub repository', documentation: 'Documentation', license: 'License' },

  copy: {
    copy: 'Copy',
    copied: COPIED,
    install: 'Copy install',
    manual: 'Press Ctrl/Cmd+C to copy.',
    manualBefore: 'Press Ctrl/Cmd+C to copy:',
    setupLabel: 'Copy marketplace setup command',
    installLabel: (target: string) => `Copy install command for ${target}`,
    pluginsLabel: 'Copy the plugins command',
    menuLabel: 'Copy the plugin menu command',
    reloadLabel: 'Copy the reload command',
    sourceLabel: 'Copy marketplace source',
  },

  install: {
    surfaces: 'Where you use Claude Code',
    terminal: 'Terminal',
    panel: 'Chat panel',
    terminalHint: 'For Claude Code in a terminal, including the terminal inside VS Code or Cursor. Start it with “claude”.',
    panelHint: 'For the Claude Code side panel in VS Code or Cursor.',
    menuCommand: '/plugin',
    panelCommand: '/plugins',
    reloadCommand: '/reload-plugins',
    openMenu: 'Type this and press Enter',
    addTerminal: 'Open Marketplaces, choose Add Marketplace, paste this and press Enter',
    installTerminal: (name: string) => `Select the new marketplace, choose Browse plugins, choose ${name}, then Install for you`,
    reload: 'Close the menu with Esc, then type this',
    check: (name: string) => `To check, open the menu again: ${name} is listed under Installed`,
    shortcut: 'Shortcut: type the commands instead of using the menu',
    openPanel: 'Type this in the chat and press Enter',
    addPanel: 'Open Marketplaces, paste this and select Add',
    installPanel: (name: string) => `Open Plugins, find ${name} and select Install, then Install for you`,
    newSession: 'Start a new chat session',
  },

  stable: {
    title: 'Return to the stable version',
    lead: (latest: string, stable: string) => `The latest release is ${latest}. If it causes trouble, return to ${stable}, the last release that was verified in a real project.`,
    where: 'Run these one by one in your shell, not in a Claude Code session. Then start a new session.',
    steps: [
      'Remove the latest version',
      'Remove dependencies that are no longer needed',
      'Add the stable channel',
      'Install the stable version',
      'Check the active version',
    ],
    copyLabel: (step: string) => `Copy command: ${step}`,
  },

  type: {
    one: { plugin: 'Plugin', skill: 'Skill', agent: 'Agent', command: 'Command', hook: 'Hook', mcp: 'MCP' },
    filter: { plugin: 'Plugins', skill: 'Skills', agent: 'Agents', command: 'Commands', hook: 'Hooks', mcp: 'MCP', all: 'All' },
    group: { skill: 'Skills', agent: 'Agents', command: 'Commands', hook: 'Hooks', mcp: 'MCP servers' },
  },

  hero: {
    eyebrow: 'Claude Code plugins',
    titleStart: 'Find your next',
    titleEnd: 'building block.',
    lead: `Browse the plugins, skills, agents, commands, hooks and MCP servers in ${BRAND}, then copy the command that installs them.`,
  },

  search: {
    region: 'Search',
    label: 'Search the marketplace',
    clear: 'Clear search',
    hint: 'Matches keywords and common typos.',
    hintLoading: 'Search will be available when the catalogue loads.',
    hintError: 'Retry loading the catalogue to search.',
    hintEmpty: 'Search is unavailable until plugins are published.',
  },

  filters: {
    region: 'Catalogue filters',
    title: 'Filters',
    active: (count: number) => `${count} active`,
    clearAll: 'Clear all',
    clear: 'Clear filters',
    type: 'Type',
    keywords: 'Keywords',
    authors: 'Authors',
  },

  sort: {
    label: 'Sort by',
    relevance: 'Relevance',
    newest: 'Newest',
    updated: 'Recently updated',
    'name-asc': 'Name A–Z',
    'name-desc': 'Name Z–A',
  },

  results: {
    browsing: 'Marketplace catalogue',
    searching: 'Search results',
    count: (count: number) => `${count} ${count === 1 ? 'result' : 'results'}`,
    showMore: 'Show more',
    noneTitle: 'No matching results',
    noneText: 'Try adjusting your search or removing some filters.',
  },

  card: {
    version: (version: string, stable?: string) => (!stable ? `v${version}` : stable === version ? `Stable ${stable}` : `Latest ${version} · Stable ${stable}`),
    installsWith: 'Installs with',
    keywords: 'Keywords',
    updated: (date: string) => `Updated ${date}`,
    details: 'View details',
    detailsLabel: (name: string) => `View details for ${name}`,
  },

  empty: {
    title: 'Something great is coming.',
    lead: 'The marketplace is just getting started.',
    text: 'New plugins, skills and agents will appear here as they are published.',
    link: 'Explore on GitHub',
  },

  load: {
    busy: 'Loading plugins and search data…',
    failed: 'Couldn’t load the catalogue',
    retry: 'Retry',
    reload: 'Reload page',
    openRepository: 'Open the repository',
    timeout: 'Loading took longer than 10 seconds.',
    unexpected: 'Unexpected error.',
    unreachable: 'The file could not be reached.',
    missing: 'The file was not found; this page is out of date.',
    rateLimited: 'GitHub Pages is rate limiting requests. Try again in a minute.',
    serverAnswered,
    noDataFiles: 'The page does not name its data files.',
    notJson: 'The file is not valid JSON.',
    badCatalogue: 'The catalogue has an unsupported format.',
    badIndex: 'The search index could not be read.',
  },

  docs: {
    loading: LOADING_DOCUMENT,
    failed: 'Couldn’t load the documents',
    unavailable: 'This document is not available.',
    truncated: 'This document is truncated.',
    readOnGitHub: 'Read the full file on GitHub',
    missing: 'The document file was not found; this page is out of date.',
    serverAnswered,
    badFormat: 'The document file has an unsupported format.',
    unreadable: 'The document file could not be loaded.',
    fields: {
      name: 'Name', description: 'Description', model: 'Model', tools: 'Tools', disallowedTools: 'Disallowed tools',
      'allowed-tools': 'Allowed tools', 'disallowed-tools': 'Disallowed tools', version: 'Version', license: 'License',
    },
  },

  notFound: {
    title: 'Not found',
    text: 'This page does not exist in the catalogue.',
    removedTitle: 'This plugin was removed',
    removedText: 'It is no longer in the catalogue.',
    back: 'Back to catalogue',
  },

  detail: {
    renamedFrom: (name: string) => `Renamed from ${name}`,
    componentMissing: 'Component not found. Showing the plugin instead.',
    readme: 'README',
    noReadme: 'No README is provided.',
    components: 'Components',
    documents: 'Documents',
    changelog: 'CHANGELOG',
    hookNote: (event: string, matcher?: string) => `Event ${event}${matcher ? `, matcher ${matcher}` : ''}; see “${DECLARED}”.`,
    mcpNote: (transport: string) => `Transport ${transport}; see “${DECLARED}”.`,
    componentLink: 'Link to component',
    installation: 'Installation',
    info: 'Plugin info',
    author: 'Author',
    license: 'License',
    version: 'Version',
    stableVersion: 'Stable',
    updated: 'Updated',
    source: 'Source',
    homepage: 'Homepage',
    repository: 'Repository',
  },

  declared: {
    title: DECLARED,
    notice: 'This is metadata the plugin declares in its own files, taken from the repository at the built commit. This site has not executed, tested or audited it, and it is not a security guarantee.',
    commandLabel: 'Command as declared',
    truncated: 'truncated',
    seeSource: 'see the source',
    skillTools: (name: string) => `Tools declared by the skill · ${name}`,
    agentTools: (name: string) => `Tools declared by the agent · ${name}`,
    disallowedTools: 'Disallowed tools:',
    model: (model: string) => `Model: ${model}`,
    hook: (name: string) => `Hook · ${name}`,
    hookType: (type: string) => `Type: ${type}`,
    mcpServer: (name: string) => `MCP server · ${name}`,
    transport: (transport: string) => `Transport: ${transport}`,
    environment: 'Environment variables (names only)',
    headers: 'Headers (names only)',
    dependencies: 'Dependencies',
    prerequisites: PREREQUISITES,
    noPrerequisites: 'No prerequisites listed in README',
    notes: 'Also in this plugin',
    keyNotIndexed: (key: string) => `${key} is declared in plugin.json and is not indexed`,
    dirNotIndexed: (dir: string) => `${dir}/ is present and is not indexed`,
  },
} as const;
