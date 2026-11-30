BEGIN;
SET LOCAL lock_timeout = '10s';

ALTER TABLE order_sale_issuances
  ADD COLUMN document_number text,
  DROP CONSTRAINT order_sale_issuances_finalized,
  ADD CONSTRAINT order_sale_issuances_document_number
    CHECK (document_number IS NULL OR (document_number ~ '^[A-Z0-9][A-Z0-9/-]{0,39}$' AND document_number ~ '[0-9]')),
  ADD CONSTRAINT order_sale_issuances_finalized
    CHECK (status <> 'FINALIZADA' OR ((document_number IS NOT NULL OR finalized_document_id IS NOT NULL) AND finalized_at IS NOT NULL AND finalized_by IS NOT NULL));

COMMIT;
