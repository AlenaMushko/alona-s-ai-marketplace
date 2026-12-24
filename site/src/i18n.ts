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
    install: 'Copy for terminal',
    manual: 'Press Ctrl/Cmd+C to copy.',
    manualBefore: 'Press Ctrl/Cmd+C to copy:',
    setupLabel: 'Copy marketplace setup command',
    installLabel: (target: string) => `Copy install command for ${target}`,
    cardLabel: (target: string) => `Copy for terminal: install command for ${target}`,
    pluginsLabel: 'Copy the plugins command',
    sourceLabel: 'Copy marketplace source',
  },

  install: {
    surfaces: 'Where you use Claude Code',
    editor: 'VS Code / Cursor',
    terminal: 'Terminal',
    pluginsCommand: '/plugins',
    openPlugins: '1. Type this in the Claude Code chat and press Enter',
    addSource: '2. Open Marketplaces, paste this and select Add',
    selectPlugin: (name: string) => `3. Open Plugins, find ${name} and select Install`,
    terminalHint: 'Run these in your shell. Inside a Claude Code terminal session, type /plugin instead of claude plugin.',
    stepMarketplace: '1. Add the marketplace',
    stepPlugin: '2. Install the plugin',
    after: 'Then start a new Claude Code session.',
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
    version: (version: string) => `v${version}`,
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
