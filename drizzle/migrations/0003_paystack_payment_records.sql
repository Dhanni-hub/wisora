ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS failure_reason text;

CREATE TABLE IF NOT EXISTS public.payment_records(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'paystack',
  reference text NOT NULL,
  provider_transaction text,
  provider_event_id text,
  status text NOT NULL DEFAULT 'pending',
  amount integer NOT NULL CHECK(amount>=0),
  currency text NOT NULL DEFAULT 'NGN',
  customer_email text,
  raw_data jsonb NOT NULL DEFAULT '{}',
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(reference),
  UNIQUE(provider_event_id)
);

CREATE INDEX IF NOT EXISTS payment_records_order ON public.payment_records(order_id);
CREATE INDEX IF NOT EXISTS payment_records_reference ON public.payment_records(reference);

ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.payment_records TO service_role;
