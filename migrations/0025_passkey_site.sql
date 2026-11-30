-- Our own address (D102, 0.91.0): the app moves to app.greentracker.app, and a passkey only works on the address it was
-- made on (its relying party). One new column, empty for every passkey that exists, so nothing already stored changes,
-- and the previous build keeps working while this is applied (it never reads it).
--
-- rp_id: the relying party the passkey was made for ("greentracker.app"). Empty (NULL): made before D102, on the old
-- address (green-tracker.green-tracker.workers.dev on live). The app counts and lists only the passkeys that work on the
-- address it's opened on (server/lib/site.ts), so Settings shows Face ID as off at the new address until it's added
-- there. Never sent to anyone else, never in Export or Restore (passkeys never are).
ALTER TABLE passkeys ADD COLUMN rp_id TEXT;
