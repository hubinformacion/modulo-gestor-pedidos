BEGIN;
SET LOCAL lock_timeout = '10s';

ALTER TABLE orders
  ADD COLUMN is_complimentary boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT orders_complimentary_fields CHECK (
    NOT is_complimentary OR (
      total = 0 AND discount_total = 0 AND coupon_id IS NULL
      AND payment_accounts IS NULL AND payment_guide_hash IS NULL
      AND order_status <> 'PENDIENTE_PAGO'
      AND payment_status_universidad IN ('VERIFICADO', 'NO_APLICA')
      AND payment_status_instituto IN ('VERIFICADO', 'NO_APLICA')
    )
  );

-- A complimentary order starts in distribution and has no deposit voucher.
ALTER TABLE treasury_payment_notices ALTER COLUMN receipt_id DROP NOT NULL;

COMMIT;
