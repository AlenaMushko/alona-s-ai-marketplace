import { useId } from 'react';
import { t } from '../i18n.ts';
import { Icon } from '../icons.tsx';
import { TYPE_ICON } from './ResultCard.tsx';
import { TYPE_ORDER, type EntryType } from '../search/entries.ts';
import { CLEARED, activeCount, checkedTypes, isCleared, toggleType, type Facets, type Filters, type TypeChoice } from '../search/filters.ts';

type Props = { filters: Filters; facets: Facets; searching: boolean; wide: boolean; open: boolean; disabled?: boolean; onToggle: () => void; onChange: (f: Filters) => void };

export function FilterPanel({ filters, facets, searching, wide, open, disabled = false, onToggle, onChange }: Props) {
  const panelId = useId();
  const active = activeCount(filters);
  const shown = checkedTypes(filters, searching);
  const checked = (v: TypeChoice) => (v === 'all' ? shown.length === TYPE_ORDER.length : shown.includes(v));
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const typeRows: { v: TypeChoice; label: string; icon?: EntryType }[] = [...TYPE_ORDER.map((type) => ({ v: type as TypeChoice, label: t.type.filter[type], icon: type })), { v: 'all', label: t.type.filter.all }];
  const showPanel = wide || open;
  return (
    <aside className="filters" aria-label={t.filters.region}>
      {wide ? null : (
        <button type="button" className="outline-button filter-toggle" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          <Icon name="filter" size={18} />
          <span>{t.filters.title}</span>
          {active ? <span className="count-chip" aria-label={t.filters.active(active)}>{active}</span> : null}
          <span className={`chev${open ? ' open' : ''}`}><Icon name="chevron" size={16} /></span>
        </button>
      )}
      <div className={`filter-collapse${showPanel ? ' is-open' : ''}`} inert={!showPanel}>
      <div className="filter-clip">
      <div id={panelId} className="filter-panel panel">
        <div className="filter-head">
          <h2>{t.filters.title}</h2>
          <button type="button" className="link-button" disabled={disabled || isCleared(filters)} onClick={() => onChange(CLEARED)}>{t.filters.clearAll}</button>
        </div>
        <fieldset className="filter-group">
          <legend>{t.filters.type}</legend>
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
          { key: 'keywords' as const, title: t.filters.keywords, items: facets.keywords },
          { key: 'authors' as const, title: t.filters.authors, items: facets.authors },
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
