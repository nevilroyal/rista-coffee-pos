-- =============================================================
--  RISTA COFFEE PRO  —  Development Seed Data (v2)
--  Run AFTER database_setup.sql
--  Includes: 1 admin, 3 staff, 24 menu items, 2 shifts,
--            10 transactions with items, AI metrics
-- =============================================================

USE rista_db_v2;

-- ─────────────────────────────────────────────────────────────
-- Users  (passwords are bcrypt hashes of the plain-text shown)
--   admin   → password: Admin@Rista1
--   staff_1 → password: Staff@123
--   staff_2 → password: Staff@123
--   staff_3 → password: Staff@123
-- ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO users (id, username, email, password_hash, google_id, role) VALUES
(1, 'Rista Admin',   'admin@ristacoffee.com',  '$2b$12$KixJ9u9ZFVe8fZfRGxUjr.ozNjNfJK9VTjcLPqlFrj3VByRq7ITVK', NULL, 'admin'),
(2, 'Arjun Mehta',   'arjun@ristacoffee.com',  '$2b$12$Thl3FS7V0e8X/z2hd3m2jOajmTfbgQv9J0OsPjHRhBNUAEzMSA.Tu', NULL, 'staff'),
(3, 'Priya Sharma',  'priya@ristacoffee.com',  '$2b$12$Thl3FS7V0e8X/z2hd3m2jOajmTfbgQv9J0OsPjHRhBNUAEzMSA.Tu', NULL, 'staff'),
(4, 'Neel Kapoor',   'neel@ristacoffee.com',   '$2b$12$Thl3FS7V0e8X/z2hd3m2jOajmTfbgQv9J0OsPjHRhBNUAEzMSA.Tu', NULL, 'staff');

-- Local demo login users used by the frontend login form
INSERT INTO users (username, email, password_hash, role, is_active)
VALUES
('Admin', 'local.admin@ristacoffee.com', '$2b$10$bL2qqxcQ4/RFSTHF2Pd1P.VBwol7KJivFcRCaNP5bvPIi7s0IoQZi', 'admin', 1),
('Staff', 'local.staff@ristacoffee.com', '$2b$10$4P1ZnVMJ5//qp8KWburRmuv7fEx045D/tGsXIeMars3D.vYOw4I/C', 'staff', 1)
ON DUPLICATE KEY UPDATE
  username = VALUES(username),
  password_hash = VALUES(password_hash),
  role = VALUES(role),
  is_active = 1;


-- ─────────────────────────────────────────────────────────────
-- Menu Items
-- ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO menu_items (id, name, category, unit_price, image_url, status, inventory_count, low_stock_threshold) VALUES
-- Coffee
(1,  'Espresso',               'Coffee',             90.00, '/images/menu/item-1.jpg',  'active', 200, 20),
(2,  'Americano',              'Coffee',            110.00, '/images/menu/item-2.jpg',  'active', 180, 20),
(3,  'Cappuccino',             'Coffee',            140.00, '/images/menu/item-3.jpg',  'active', 150, 15),
(4,  'Latte',                  'Coffee',            150.00, '/images/menu/item-4.jpg',  'active', 150, 15),
(5,  'Cold Brew',              'Coffee',            180.00, '/images/menu/item-5.jpg',  'active',  80, 10),
(6,  'Flat White',             'Coffee',            160.00, '/images/menu/item-6.jpg',  'active', 100, 10),
(7,  'Mocha',                  'Coffee',            170.00, '/images/menu/item-7.jpg',  'active',  90, 10),
(8,  'Filter Kaapi',           'Coffee',             80.00, '/images/menu/item-8.jpg',  'active', 250, 25),
-- Tea
(9,  'Masala Chai',            'Tea',                60.00, '/images/menu/item-9.jpg',  'active', 300, 30),
(10, 'Green Tea',              'Tea',                80.00, '/images/menu/item-10.jpg', 'active', 200, 20),
(11, 'Kashmiri Kahwa',         'Tea',               120.00, '/images/menu/item-11.jpg', 'active',  60,  8),
-- Food
(12, 'Croissant',              'Food',              120.00, '/images/menu/item-12.jpg', 'active',  50,  8),
(13, 'Banana Bread',           'Food',              100.00, '/images/menu/item-13.jpg', 'active',  40,  8),
(14, 'Avocado Toast',          'Food',              220.00, '/images/menu/item-14.jpg', 'active',  30,  5),
(15, 'Chicken Sandwich',       'Food',              250.00, '/images/menu/item-15.jpg', 'active',  40,  5),
(16, 'Veggie Wrap',            'Food',              200.00, '/images/menu/item-16.jpg', 'active',  35,  5),
-- Desserts
(17, 'Tiramisu',               'Dessert',           180.00, '/images/menu/item-17.jpg', 'active',  25,  5),
(18, 'Chocolate Brownie',      'Dessert',           110.00, '/images/menu/item-18.jpg', 'active',  30,  5),
(19, 'Cheesecake Slice',       'Dessert',           160.00, '/images/menu/item-19.jpg', 'active',  20,  4),
-- Cold / Specialty
(20, 'Mango Lassi',            'Cold',              120.00, '/images/menu/item-20.jpg', 'active',  60, 10),
(21, 'Iced Matcha Latte',      'Cold',              190.00, '/images/menu/item-21.jpg', 'active',  50,  8),
(22, 'Strawberry Smoothie',    'Cold',              160.00, '/images/menu/item-22.jpg', 'active',  45,  8),
-- Low-stock demo items (below threshold — will trigger admin alerts)
(23, 'Seasonal Special',       'Coffee',            220.00, '/images/menu/item-23.jpg', 'active',   6, 10),
(24, 'Truffle Mushroom Toast', 'Food',              280.00, '/images/menu/item-24.jpg', 'active',   3,  5);


-- ─────────────────────────────────────────────────────────────
-- Shifts  (two shifts: one closed, one open)
-- ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO shifts (id, user_id, start_time, end_time, opening_cash, closing_cash, status) VALUES
(1, 2, '2026-03-14 08:00:00', '2026-03-14 16:00:00', 2000.00, 9850.00, 'closed'),
(2, 3, '2026-03-15 08:00:00', NULL,                  2000.00, NULL,    'open');


-- ─────────────────────────────────────────────────────────────
-- Transactions
-- ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO transactions
  (id, user_id, shift_id, total_gross, total_net, lounge_surcharge,
   location, table_number, arrival_time, departure_time,
   payment_method, split_details, is_qr_order, status, created_at)
VALUES
-- Yesterday's closed shift (shift 1 / staff arjun)
(1,  2, 1,  430.00,  451.50,   0.00, 'Indoor',  'T1',  NULL, NULL, 'Cash',  NULL, 0, 'completed', '2026-03-14 09:12:00'),
(2,  2, 1,  290.00,  304.50,   0.00, 'Terrace', 'T5',  NULL, NULL, 'UPI',   NULL, 0, 'completed', '2026-03-14 10:25:00'),
(3,  2, 1,  620.00,  651.00,   0.00, 'Garden',  'G2',  NULL, NULL, 'Card',  NULL, 0, 'completed', '2026-03-14 11:40:00'),
(4,  2, 1, 1100.00, 1155.00, 250.00, 'Lounge',  'L1',  '2026-03-14 12:00:00', '2026-03-14 13:00:00', 'UPI', NULL, 0, 'completed', '2026-03-14 13:05:00'),
(5,  2, 1,  380.00,  399.00,   0.00, 'Indoor',  'T2',  NULL, NULL, 'Split', '{"Cash":200,"UPI":199}', 1, 'completed', '2026-03-14 14:30:00'),
(6,  2, 1,  450.00,  472.50,   0.00, 'Terrace', 'T7',  NULL, NULL, 'Card',  NULL, 0, 'completed', '2026-03-14 15:10:00'),

-- Today's open shift (shift 2 / staff priya)
(7,  3, 2,  260.00,  273.00,   0.00, 'Indoor',  'T3',  NULL, NULL, 'UPI',   NULL, 0, 'completed', '2026-03-15 08:55:00'),
(8,  3, 2,  540.00,  567.00,   0.00, 'Garden',  'G1',  NULL, NULL, 'Cash',  NULL, 1, 'completed', '2026-03-15 09:30:00'),
(9,  3, 2,  890.00,  934.50, 250.00, 'Lounge',  'L2',  '2026-03-15 10:00:00', '2026-03-15 11:00:00', 'Card', NULL, 0, 'completed', '2026-03-15 11:05:00'),
(10, 3, 2,  330.00,  346.50,   0.00, 'Terrace', 'T4',  NULL, NULL, 'UPI',   NULL, 0, 'pending',   '2026-03-15 11:45:00');


-- ─────────────────────────────────────────────────────────────
-- Transaction Items
-- ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO transaction_items (transaction_id, menu_item_id, quantity, unit_price, modifiers) VALUES
-- TXN 1: Espresso x2 + Croissant x2
(1, 1,  2,  90.00, NULL),
(1, 12, 2, 120.00, NULL),

-- TXN 2: Latte x1 + Banana Bread x1
(2, 4,  1, 150.00, '["Oat Milk"]'),
(2, 13, 1, 100.00, NULL),

-- TXN 3: Cold Brew x2 + Chicken Sandwich x1 + Mocha x1
(3, 5,  2, 180.00, '["Extra Shot"]'),
(3, 15, 1, 250.00, NULL),
(3, 7,  1, 170.00, '["Less Sugar"]'),

-- TXN 4: Lounge session — Iced Matcha x2 + Tiramisu x2 + Lounge surcharge via transaction.lounge_surcharge
(4, 21, 2, 190.00, NULL),
(4, 17, 2, 180.00, NULL),
-- + ₹250 lounge_surcharge is stored at transaction level (not as a menu item)

-- TXN 5: Cappuccino x1 + Veggie Wrap x1
(5, 3,  1, 140.00, '["Alt Milk","No Sugar"]'),
(5, 16, 1, 200.00, NULL),

-- TXN 6: Filter Kaapi x3 + Masala Chai x2
(6, 8,  3,  80.00, NULL),
(6, 9,  2,  60.00, NULL),

-- TXN 7: Americano x1 + Cheesecake Slice x1
(7, 2,  1, 110.00, NULL),
(7, 19, 1, 160.00, NULL),

-- TXN 8: Green Tea x2 + Avocado Toast x1 + Mango Lassi x1
(8, 10, 2,  80.00, NULL),
(8, 14, 1, 220.00, NULL),
(8, 20, 1, 120.00, NULL),

-- TXN 9: Lounge — Flat White x2 + Brownie x2 + Strawberry Smoothie x1
(9, 6,  2, 160.00, NULL),
(9, 18, 2, 110.00, NULL),
(9, 22, 1, 160.00, '["Less Ice"]'),

-- TXN 10: Espresso x1 + Latte x1
(10, 1, 1,  90.00, NULL),
(10, 4, 1, 150.00, '["Oat Milk","Extra Shot"]');


-- ─────────────────────────────────────────────────────────────
-- Model Metrics  (initial AI performance values)
-- ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO model_metrics (metric_name, metric_value, model_version) VALUES
('R2_Score',       0.9200, 'rf-v1.0'),
('MAE',          168.4000, 'rf-v1.0'),
('RMSE',         241.3000, 'rf-v1.0');
