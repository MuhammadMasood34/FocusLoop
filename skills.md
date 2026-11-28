# Focus Loop project guidance

## Components

- Keep countdown math, phase transitions, and storage migration in `app/timer.ts`. Keep React views responsible for rendering and input. Put Firebase calls in the Firebase module and its sync hook.
- Reuse the preset form on the Timer screen and in Settings. Reuse native dialogs for confirmation and shared button, card, and field classes for common controls.
- Give icon-only buttons accessible names. Label form fields, return focus when dialogs close, and announce completed sessions without announcing every timer tick.

## Styles

- Put shared styles in `app/globals.css`. Reuse the existing color, border, spacing, and typography variables. Add dark-mode values alongside the existing theme tokens.
- Size the Timer view against both width and height. Check that all three phase buttons fit at 1024 × 720 and that tablet and phone layouts can scroll without horizontal overflow.
- Keep timer updates in React state with an absolute deadline. Persist browser state at transitions and preference changes so the timer can recover after reload.

## Firebase setup

1. Register a Web App in your Firebase project. Copy `.env.example` to `.env.local` and fill in its four `NEXT_PUBLIC_FIREBASE_*` variables from the Web App config. Set the same variables in Vercel before building there.
2. Enable **Email/Password** in Firebase Authentication and create a Firestore database. Publish `firestore.rules` in the Firestore console or run `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID` with an authenticated Firebase CLI.
3. Keep `.env.local` and any private credentials out of Git. The app uses the public Web App configuration. Firestore rules restrict access by the signed-in user’s UID.

## Data and verification

- Keep each account’s browser state separate from guest data and other accounts. Upload one document with a stable session ID on genuine focus completion. A failed upload stays queued for retry. Breaks, countdown ticks, settings, and resets stay in the browser.
- Reset session counters locally and keep completed history available in Sessions. Confirm the reset before applying it.
- Run `npm run build` and verify the ring, focus completion, reset, preset editing, and account switching. When checking Firestore, verify that a user can read and create their own completion and that cross-account reads and writes are denied.
