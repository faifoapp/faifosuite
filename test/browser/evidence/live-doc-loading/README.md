# LiveDoc loading states and height token

Chromium captures at 1440px and 390px, in `en`, `vi` and `ja`, light and dark.
`suite-*` is the editor with the backend tokens, `flow-*` the same editor under
the Flow UI stylesheet. States: first read pending, empty document, ready, long
text, ready with `--flow-editor-min-block-size: 3rem`, and a refused read.
`measurements.txt` holds every box in all twelve captures.

- Writing area minimum height: 160px by default, 48px with the token.
- Pending: `contenteditable="false"`, `aria-busy="true"`. Ready and empty:
  editable, not busy. Refused: not editable, not busy, toolbar hidden.
- Text: 13px/20.8px/400 (`suite`), 14px/22.4px/400 (`flow`).
- Inset (block, inline): 4px 12px or 4px 8px (`suite`), 4px 16px (`flow`).
- Toolbar to writing area gap 0px, empty presence row 0px high, no page, editor
  or text overflow.
- Toolbar control height: 32px at 1440px and 44px at 390px (`flow`); 19, 24 and
  25px (`suite`).

Seen in the captures and not changed by this work: the `suite` toolbar controls
have uneven heights with these stylesheets, and several `ja` editor labels in
`live-doc-shell.tsx` are Chinese.
