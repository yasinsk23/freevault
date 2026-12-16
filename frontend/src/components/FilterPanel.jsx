import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";

const SORT_OPTIONS = [
  { value: "relevance", label: "Best match" },
  { value: "featured", label: "Featured first" },
  { value: "popular", label: "Most popular" },
  { value: "newest", label: "Recently added" },
  { value: "updated", label: "Recently updated" },
  { value: "name", label: "Name A–Z" },
];

function SelectField({ id, label, value, onChange, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="select-wrap">
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
          {children}
        </select>
        <ChevronDown size={15} aria-hidden="true" className="select-chevron" />
      </div>
    </div>
  );
}

export default function FilterPanel({ filters, values, onChange, onClear }) {
  const softwareTypes = filters?.software_types || {};
  const activeFilterCount = ["platform", "software_type", "license", "health"].filter(
    (key) => values[key],
  ).length;

  return (
    <div className="filter-panel">
      <div className="filter-title">
        <span>
          <SlidersHorizontal size={16} aria-hidden="true" />
          Refine
        </span>
        {activeFilterCount > 0 && (
          <button type="button" className="text-button" onClick={onClear}>
            <RotateCcw size={13} aria-hidden="true" />
            Clear {activeFilterCount}
          </button>
        )}
      </div>

      <SelectField
        id="filter-platform"
        label="Platform"
        value={values.platform || ""}
        onChange={(value) => onChange("platform", value)}
      >
        <option value="">Any platform</option>
        {(filters?.platforms || []).map((platform) => (
          <option key={platform.slug} value={platform.slug}>
            {platform.name}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="filter-type"
        label="Software type"
        value={values.software_type || ""}
        onChange={(value) => onChange("software_type", value)}
      >
        <option value="">Any type</option>
        {Object.entries(softwareTypes).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="filter-license"
        label="License"
        value={values.license || ""}
        onChange={(value) => onChange("license", value)}
      >
        <option value="">Any open license</option>
        {(filters?.licenses || []).map((license) => (
          <option key={license.spdx_id} value={license.spdx_id}>
            {license.spdx_id}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="filter-health"
        label="Project health"
        value={values.health || ""}
        onChange={(value) => onChange("health", value)}
      >
        <option value="">Any health status</option>
        {(filters?.health || []).map((health) => (
          <option key={health.slug} value={health.slug}>
            {health.name}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="filter-sort"
        label="Sort by"
        value={values.sort || "featured"}
        onChange={(value) => onChange("sort", value)}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
