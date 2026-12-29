# LiveDoc loading states and height token

Chromium captures at 1280px and 390px, in `en` and `vi`. `suite-*` is the
editor with the backend tokens, `flow-*` the same editor under the Flow UI
stylesheet. Each shows: first read pending, ready, ready with
`--flow-editor-min-block-size: 3rem`, and a refused read.

Measured identically in all four captures:

- Writing area minimum height: 160px by default, 48px with the token, in both stylesheets.
- Pending: `contenteditable="false"`, `aria-busy="true"`. Ready: editable, not busy.
  Refused: not editable, not busy, toolbar hidden.
- Toolbar to writing area gap 0px, empty presence row 0px high, no page or editor overflow.
