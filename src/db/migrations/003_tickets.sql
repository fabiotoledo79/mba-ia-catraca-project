CREATE TABLE tickets (
  id text PRIMARY KEY,
  event_id text NOT NULL REFERENCES events (id),
  participant_id text REFERENCES users (id),
  buyer_email text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('web', 'api')),
  code text NOT NULL UNIQUE,
  price_cents integer NOT NULL CHECK (price_cents > 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  checked_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX tickets_event_status ON tickets (event_id, status);
CREATE INDEX tickets_participant ON tickets (participant_id);

CREATE TABLE gateway_charges (
  ticket_id text PRIMARY KEY REFERENCES tickets (id),
  outcome text NOT NULL CHECK (outcome IN ('approved', 'declined')),
  respond_at timestamptz NOT NULL,
  delivered_at timestamptz
);

CREATE INDEX gateway_charges_due ON gateway_charges (respond_at) WHERE delivered_at IS NULL;
