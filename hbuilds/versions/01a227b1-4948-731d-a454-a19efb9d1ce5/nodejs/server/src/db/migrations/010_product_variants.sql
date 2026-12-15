-- Groups products that are the same model but differ in processor / RAM / storage.
-- Nothing is deleted: every product row keeps its own price, stock, specs and photos.
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS family_slug  TEXT,
  ADD COLUMN IF NOT EXISTS family_title TEXT,
  ADD COLUMN IF NOT EXISTS opt_cpu      TEXT,
  ADD COLUMN IF NOT EXISTS opt_ram      TEXT,
  ADD COLUMN IF NOT EXISTS opt_storage  TEXT,
  ADD COLUMN IF NOT EXISTS merged_into  INTEGER REFERENCES products(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS products_family_idx ON products (family_slug);
CREATE INDEX IF NOT EXISTS products_merged_idx ON products (merged_into);
