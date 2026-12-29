# Cedar Sound UI standard

Applies to every dashboard view, dialog, table, form, card and portable build.

## Controls

- Use short labels that describe the outcome, such as **Review inventory**, **Export JSON** or **Show more records**. Omit decorative arrows, including on cards and download actions.
- Reserve custom chevrons for expanding and collapsing content. Use a button with aria-expanded and aria-controls and synchronize its state with the panel. Keep native form controls accessible.
- Use icons only when they convey useful information or perform an action. An icon-only close button needs an accessible name and visible keyboard focus. Omit redundant symbols next to labels.
- Use the shared button classes. Choose `button primary` for the main action in a group, `button secondary` for supporting actions, `text-button` for inline actions and `icon-button` for compact named controls. Preserve focus, hover and disabled states. Keep navigation, tabs and filters visually distinct from commands.

## Information density

Give space to evidence, scope, dates and decisions. Use aligned columns, concise headings and consistent spacing. A clickable finding title is the single entry point for details. Use numbered steps for ordered processes. Pair status colors with words or counts. Keep source and freshness visible even on narrow screens.

## Review before merging

Run `npm test`. Check keyboard navigation, the focus indicator, close controls and the accessible name of every icon-only button. Review a wide screen and a 390 px viewport with both simulated and imported evidence. Verify that only data tables scroll horizontally and that labels remain legible. Check the portable build after running `node scripts/portable.cjs`.
