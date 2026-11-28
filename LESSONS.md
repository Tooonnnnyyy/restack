# LESSONS

- Figma plugin API: passing `opacity` inside the paint given to `setBoundVariableForPaint` is dropped. Spread the returned paint and set `opacity` after: `{...paint, opacity: 0.1}`.
- Figma plugin API: text nodes have no padding. Space a heading with the parent's `itemSpacing`.
- A failed `use_figma` script leaves no partial nodes; check the page once, then retry the fixed script.
- Chrome speech synthesis sometimes never fires `onend`. Every utterance needs a timeout guard, and long text is spoken sentence by sentence.
- Spoken times that end in "p.m." plus a sentence period read as "p.m.." in the transcript; collapse double periods.
- Figma: a variable-bound paint with opacity, set in the same script that creates the node, renders opaque. Re-assign `{...boundPaint, opacity}` in a later script, and give the paint the token's real base colour so an unresolved binding still looks right.
- Figma: `arcData` on a stroked ellipse draws a wedge, not a progress arc. Draw the arc as an SVG path with a round cap.
