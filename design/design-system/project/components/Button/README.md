# Button

Raised, outlined buttons that press like keys. **primary** (violet) is the main action in a card or view. **go** (lime) is the single "do it now" action in a view (for example *Approve* on the open card), used once at most. **ghost** is for secondary actions inside action bars. **danger** is for destructive ones.

- Label: verb first, sentence case ("Send reply", "Move to 4:00").
- Hover lifts 1px. Press translates 3px and swaps to `shadow-pressed`.
- `ab-btn-sm` (32px) goes in feed rows. The default is 40px.
- A keyboard hint may follow the label: `<span class="ab-kbd">E</span>`.
- The consumer provides: the label, the click handler, and the disabled state while a request is pending.
