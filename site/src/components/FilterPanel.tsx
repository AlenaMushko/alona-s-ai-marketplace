import { useId } from 'react';
import { Icon } from '../icons.tsx';
import { TYPE_ICON, TYPE_LABEL } from './ResultCard.tsx';
import { TYPE_ORDER, type EntryType } from '../search/entries.ts';
import { INITIAL, activeCount, effectiveTypes, isInitial, toggleType, type Facets, type Filters, type TypeChoice } from '../search/filters.ts';

const TYPE_PLURAL: Record<EntryType, string> = { plugin: 'Plugins', skill: 'Skills', agent: 'Agents', command: 'Commands', hook: 'Hooks', mcp: 'MCP' };

type Props = { filters: Filters; facets: Facets; searching: boolean; wide: boolean; open: boolean; disabled?: boolean; onToggle: () => void; onChange: (f: Filters) => void };

export function FilterPanel({ filters, facets, searching, wide, open, disabled = false, onToggle, onChange }: Props) {
  const panelId = useId();
  const active = activeCount(filters);
  const shown = effectiveTypes(filters, searching);
  const checked = (v: TypeChoice) => (v === 'all' ? shown.length === TYPE_ORDER.length : shown.includes(v));
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const typeRows: { v: TypeChoice; label: string; icon?: EntryType }[] = [...TYPE_ORDER.map((t) => ({ v: t as TypeChoice, label: TYPE_PLURAL[t], icon: t })), { v: 'all', label: 'All' }];
  const showPanel = wide || open;
  return (
    <aside className="filters" aria-label="Catalogue filters">
      {wide ? null : (
        <button type="button" className="outline-button filter-toggle" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          <Icon name="filter" size={18} />
          <span>Filters</span>
          {active ? <span className="count-chip" aria-label={`${active} active`}>{active}</span> : null}
          <span className={`chev${open ? ' open' : ''}`}><Icon name="chevron" size={16} /></span>
        </button>
      )}
      <div className={`filter-collapse${showPanel ? ' is-open' : ''}`} inert={!showPanel}>
      <div className="filter-clip">
      <div id={panelId} className="filter-panel panel">
        <div className="filter-head">
          <h2>Filters</h2>
          <button type="button" className="link-button" disabled={disabled || isInitial(filters)} onClick={() => onChange(INITIAL)}>Clear all</button>
        </div>
        <fieldset className="filter-group">
          <legend>Type</legend>
          {typeRows.map(({ v, label, icon }) => (
            <label key={v} className={`filter-row${checked(v) ? ' selected' : ''}`}>
              <input type="checkbox" disabled={disabled} checked={checked(v)} onChange={() => onChange(toggleType(filters, searching, v))} />
              <Icon name={icon ? TYPE_ICON[icon] : 'search'} size={16} />
              <span className="filter-label">{label}</span>
              <span className="filter-count">{facets.types[v]}</span>
            </label>
          ))}
        </fieldset>
        {[
          { key: 'keywords' as const, title: 'Keywords', items: facets.keywords },
          { key: 'authors' as const, title: 'Authors', items: facets.authors },
        ].map(({ key, title, items }) => items.length === 0 ? null : (
          <fieldset className="filter-group" key={key}>
            <legend>{title}</legend>
            <div className="filter-scroll">
              {items.map(([value, count]) => (
                <label key={value} className={`filter-row${filters[key].includes(value) ? ' selected' : ''}`}>
                  <input type="checkbox" checked={filters[key].includes(value)} onChange={() => onChange({ ...filters, [key]: toggle(filters[key], value) })} />
                  <span className="filter-label">{value}</span>
                  <span className="filter-count">{count}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      </div>
      </div>
    </aside>
  );
}
