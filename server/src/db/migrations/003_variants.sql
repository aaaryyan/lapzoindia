-- Product variants: the same product sold in different specifications (e.g. 8 GB / 256 GB vs 16 GB / 512 GB),
-- each with its own price, stock and the specifications that differ.
CREATE TABLE product_variants (
  id         SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  label      TEXT NOT NULL,
  price      NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  specs      JSONB NOT NULL DEFAULT '{}'::jsonb,
  position   INTEGER NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX product_variants_label_idx ON product_variants (product_id, lower(label));
CREATE INDEX product_variants_product_idx ON product_variants (product_id, position, id);

ALTER TABLE order_items
  ADD COLUMN variant_id    INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
  ADD COLUMN variant_label TEXT;
