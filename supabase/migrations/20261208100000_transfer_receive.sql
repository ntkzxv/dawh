-- Transfer receive step: destination side confirms arrival. Rollback: DROP INDEX app.inventory_documents_received_by_idx; ALTER TABLE app.inventory_documents DROP COLUMN received_by_id, DROP COLUMN received_at.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='app' AND table_name='inventory_documents' AND column_name='received_at'
  ) THEN
    ALTER TABLE app.inventory_documents
      ADD COLUMN received_at timestamptz,
      ADD COLUMN received_by_id integer REFERENCES app.app_users(id);
    -- One-time backfill: transfers that existed before this migration already credited the destination.
    UPDATE app.inventory_documents SET received_at = posted_at WHERE kind = 'TRANSFER';
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS inventory_documents_received_by_idx ON app.inventory_documents(received_by_id) WHERE received_by_id IS NOT NULL;
