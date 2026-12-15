-- Products without a price used to be hidden until priced. They are now shown ("Price on request"),
-- so switch on any product that was hidden only because it had no price yet.
UPDATE products SET is_active = TRUE WHERE is_active = FALSE AND price = 0;
