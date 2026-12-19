# Claude Code implementation command for Huntloop

Audit the existing Loop component, assets, event sources, settings and tests. Implement full character animation for every state listed below and any other mascot states found in the repository. Reuse the existing component. Use loop-motion.html for visual review and loop-motion.css for its embedded sprite sheet. The GIF is a timing reference. Preserve the navy detective, orange scarf, pixel grid and transparent edges. Keep status copy separate from the art.

## Every action has a beginning, middle and end

Animate anticipation, purposeful movement, follow-through and recovery. Draw additional frames for any missing transitions. Keep feet planted until a step or jump. Give arms, eyes, scarf and props different timing. Keep hands attached to tools, preserve the silhouette, and make props enter and leave visibly. Never substitute bouncing a static image for an action. Connect each sequence to a real UI event. Keep pending activity repeatable without replaying setup or completion. One-shot actions play once. Return to rest or blend directly into the next task.

## Fishing

Use a single 96 × 72 stage, integer scaling where feasible and 12 fps. Preview data-action values are fishing, gold, empty, error, cancel, boot and sleep. These eight-second demos have scripted outcomes. For live work use the following clips.

1. Start cast once. Grip the rod, plant feet, draw the tip back, swing, release the line in an arc, land the float and show the splash.
2. At animationend enter wait. Repeat only the float, ripples, scarf, gaze and blink. Use doze after extended inactivity while a request is genuinely pending. Wake on activity. Keep the fishing line continuous.
3. Subscribe to the existing search lifecycle. Associate events with the current search ID. Buffer early results during setup. Exit waiting at a compatible frame. Never delay displaying actual results to finish the animation.
4. On a confirmed new lead use finish-fishing. Dip the float, bend the rod under tension, brace, reel, lift a wriggling fish, celebrate, lower it into the bucket, release it, show droplets, recover the line and lower the rod.
5. Use finish-gold only for the product's existing verified high-match classification. For multiple results, deduplicate lead IDs, coalesce bursts into a short catch sequence, display the real count separately, and recast only while the job continues. Never queue minutes of celebrations.
6. On successful completion with zero matches use finish-empty. Retrieve the hook, inspect it, shrug and stow the rod. Use finish-boot only for an explicitly rejected match in a playful context. Never label people as poor quality. Keep this optional.
7. On failure use finish-error. Show a snapped line, recoil and recover. Leave the actual error and retry control visible. On cancellation use finish-cancel. Retract immediately from the current position with no catch or celebration. Add short reverse transitions for interruptions during setup. Ignore stale events and clear queued outcomes on route change.
8. When finished, stow equipment and settle. Recast smoothly if another search starts. Treat sleep as an idle variant only.

## Other motion choreography

Use the six existing non-fishing clips as starting points. Extend them where necessary and build all remaining sequences.

| Event | Start → working motion → finish |
|---|---|
| Welcome | Notice user → turn, smile and wave twice → lower hand |
| Idle | Settle stance → blink, look around and breathe → turn toward next task |
| Walk | Shift weight → alternate footfalls and opposing arm swing → brake and plant feet |
| Thinking | Look up → scratch head and pause → lower hand and refocus |
| Discover | Lift binoculars → sweep, pause and adjust focus → lower binoculars |
| Research | Draw lens → follow details with eyes and magnifier → inspect and pocket lens |
| Processing | Open laptop → alternate typing hands with pauses → close and put away |
| Scan website | Unfold browser panel → scan sections and scroll → fold panel away |
| Find contacts | Open address book → turn pages and compare cards → select confirmed record or close empty |
| Verify | Raise document → scan each line → draw check only after confirmation, then file |
| Email check | Pick up envelope → inspect and rotate → stamp verified or set aside as unknown |
| Match | Compare cards → align matching details → illuminate bulb and nod |
| CRM | Open folder → insert record → close after save succeeds |
| Outreach | Fold message → seal envelope → launch only on successful send |
| Loading | Check watch → tap foot and glance around → refocus |
| Success | Crouch → jump with raised arms → land, bend knees and settle |
| Error | Stop work → inspect issue and react → reset for retry |
| No results | Look both ways → show empty hands and shrug → return to neutral |
| Inactive | Yawn → sit, sleep and breathe → wake, stretch and stand |
| Notification | Notice event → raise and wave flag → fold and stow |
| Achievement | Wind up → jump with brief confetti → land and let particles settle |
| Goodbye | Turn back → wave → walk out and clear stage |

## Integration and acceptance

- Use an isolated reusable component with action, task ID, size, visibility, motion preference and completion callback. Bind to existing app state. Keep one active sequence per instance. Handle missing events and unmount cleanup. Avoid new network requests for animation logic.
- Split demo sequences into setup, pending and outcome clips for live use. Never show a checkmark or celebration on a timer. Avoid layout shifts. Pause hidden or offscreen animations. Respect user opt-out and reduced motion with meaningful stills. Maintain accessible text status independently. Never wait for animationend for business logic.
- Preserve the existing How It Works order. Walk to each stage, perform its action, complete it and transition to the next. Label simulations as demos. Keep preview controls development-only.
- Test early, late, duplicate and stale responses, failure, retry, cancellation at every phase, rapid switching, background tabs, reduced motion, mobile and desktop. Check silhouettes, edge clipping, frame seams, tool contact, performance and cleanup. Include frame stepping, slow playback and outcome selectors in the preview.
- Audit, implement, test, repair and retest until all reachable branches pass. Update documentation. Report completed clips, remaining gaps, test evidence and genuinely blocked work. Distinguish preview behavior from live integration.
