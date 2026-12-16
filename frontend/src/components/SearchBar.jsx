import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";

export default function SearchBar({
  value,
  defaultValue = "",
  onChange,
  onSubmit,
  placeholder = "Search free and open-source apps…",
  size = "md",
  showShortcut = true,
  autoFocus = false,
  className = "",
}) {
  const controlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = controlled ? value : internalValue;
  const inputId = useId();
  const inputRef = useRef(null);

  const updateValue = (nextValue) => {
    if (!controlled) setInternalValue(nextValue);
    if (onChange) onChange(nextValue);
  };

  useEffect(() => {
    if (!showShortcut) return undefined;
    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "/") return;
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);
      if (typing) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showShortcut]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (onSubmit) onSubmit(currentValue.trim());
  };

  return (
    <form
      className={`search-bar search-bar--${size} ${className}`}
      role="search"
      onSubmit={handleSubmit}
    >
      <label className="sr-only" htmlFor={inputId}>
        Search applications
      </label>
      <Search className="search-icon" size={size === "lg" ? 21 : 18} aria-hidden="true" />
      <input
        ref={inputRef}
        id={inputId}
        data-search-input
        type="search"
        value={currentValue}
        onChange={(event) => updateValue(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
      />
      {currentValue ? (
        <button
          type="button"
          className="search-clear"
          aria-label="Clear search"
          onClick={() => {
            updateValue("");
            inputRef.current?.focus();
          }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      ) : (
        showShortcut && (
          <span className="search-shortcut" aria-hidden="true">
            /
          </span>
        )
      )}
      <button type="submit" className="search-submit" aria-label="Search">
        <span className="search-submit-label">Search</span>
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}
