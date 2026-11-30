-- Also remove placeholder rows whose content never arrived.
-- New placeholders get a 10-minute expiresAt at init, so the first condition covers them;
-- the second clears placeholders created before that change (expiresAt was NULL).
CREATE OR REPLACE FUNCTION cleanup_expired_pastes()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM "Paste"
  WHERE "expiresAt" < NOW()
     OR ("encrypted" IS NULL AND "createdAt" < NOW() - INTERVAL '1 hour');
END;
$$;
