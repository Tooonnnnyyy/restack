# LESSONS

- Figma plugin API: passing `opacity` inside the paint given to `setBoundVariableForPaint` is dropped. Spread the returned paint and set `opacity` after.
- Figma plugin API: text nodes have no padding. Space a heading with the parent's `itemSpacing`.
- Chrome speech synthesis sometimes never fires `onend`. Every utterance needs a timeout guard.
- The session scratchpad can be wiped (reboot). Keep anything needed across hours inside the repo, gitignored if private (`.port/`).
- Headless agent CLIs abort on any permission prompt. Give them a read-only allow list plus one exact command, and keep
  their sources inside the workspace.
- Owner RLS policies let a user write every column of their row. Guard paid-entitlement columns with a trigger, and keep
  "already used" history in a table the user cannot delete.
- Anything that writes data from a link (URL fragment imports) needs a per-device key and a confirm step.
- Docker Desktop with Kubernetes on uses most of a 4 GB VM; start Supabase with studio, storage, analytics and realtime off.
