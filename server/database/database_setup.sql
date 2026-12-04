-- =============================================================
--  RISTA COFFEE PRO  —  Complete Database Setup (v2)
--  Engine  : MySQL 8+
--  Charset : utf8mb4  (full Unicode + emoji support)
--  Created : 2026-03-15
--
--  Tables  (in dependency order)
--  1. users             — Auth, roles (admin / staff)
--  2. menu_items        — Product catalogue + inventory
--  3. shifts            — Staff cash‑drawer sessions
--  4. transactions      — Core sales records
--  5. transaction_items — Line‑items per sale (no more eval() !)
--  6. model_metrics     — AI model performance tracking
--  7. schema_migrations — Version tracking (internal)
-- =============================================================

CREATE DATABASE IF NOT EXISTS rista_db_v2
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE rista_db_v2;

-- ─────────────────────────────────────────────────────────────
-- 0.  Migration tracking
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS schema_migrations (
    id           INT          AUTO_INCREMENT PRIMARY KEY,
    version      VARCHAR(50)  NOT NULL UNIQUE,
    description  TEXT,
    applied_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('v2.0.0', 'Initial schema creation');


-- ─────────────────────────────────────────────────────────────
-- 1.  users
-- ─────────────────────────────────────────────────────────────
--    Supports two login pathways:
--      • Standard (email + bcrypt password_hash)
--      • Google OAuth  (google_id, password_hash NULL)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id              INT              AUTO_INCREMENT PRIMARY KEY,
    username        VARCHAR(100)     NOT NULL,
    email           VARCHAR(255)     NOT NULL,
    password_hash   VARCHAR(255)             DEFAULT NULL,  -- NULL for OAuth users
    google_id       VARCHAR(255)             DEFAULT NULL,  -- NULL for email/pass users
    role            ENUM('admin','staff')    NOT NULL DEFAULT 'staff',
    is_active       TINYINT(1)               NOT NULL DEFAULT 1,
    created_at      TIMESTAMP                NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP                NOT NULL DEFAULT CURRENT_TIMESTAMP
                                                      ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT uq_users_email     UNIQUE  (email),
    CONSTRAINT uq_users_google_id UNIQUE  (google_id),

    -- At least one auth method must be present
    CONSTRAINT chk_users_auth
        CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL)

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_users_role ON users (role);


-- ─────────────────────────────────────────────────────────────
-- 2.  menu_items
-- ─────────────────────────────────────────────────────────────
--    Replaces all hardcoded item lists.
--    inventory_count is decremented on every sale.
--    low_stock_threshold drives the admin inventory alert.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS menu_items (
    id                   INT              AUTO_INCREMENT PRIMARY KEY,
    name                 VARCHAR(255)     NOT NULL,
    category             VARCHAR(100)     NOT NULL,   -- e.g., Coffee, Tea, Food
    unit_price           DECIMAL(10,2)    NOT NULL,
    image_url            TEXT                     DEFAULT NULL,
    image_name           VARCHAR(255)             DEFAULT NULL,
    status               ENUM('active','inactive') NOT NULL DEFAULT 'active',
    inventory_count      INT              NOT NULL DEFAULT 0,
    low_stock_threshold  INT              NOT NULL DEFAULT 10,
    created_at           TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                                      ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT chk_menu_unit_price      CHECK (unit_price          >= 0),
    CONSTRAINT chk_menu_inventory       CHECK (inventory_count      >= 0),
    CONSTRAINT chk_menu_low_stock       CHECK (low_stock_threshold  >= 0)

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_menu_category ON menu_items (category);
CREATE INDEX idx_menu_status   ON menu_items (status);


-- ─────────────────────────────────────────────────────────────
-- 3.  shifts
-- ─────────────────────────────────────────────────────────────
--    Each staff session is a "shift".
--    Only one open shift per user is enforced by app logic;
--    the index below supports that check efficiently.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS shifts (
    id            INT              AUTO_INCREMENT PRIMARY KEY,
    user_id       INT              NOT NULL,
    start_time    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    end_time      DATETIME                  DEFAULT NULL,  -- NULL while open
    opening_cash  DECIMAL(10,2)    NOT NULL,
    closing_cash  DECIMAL(10,2)             DEFAULT NULL,  -- NULL while open
    status        ENUM('open','closed')     NOT NULL DEFAULT 'open',
    notes         TEXT                      DEFAULT NULL,
    created_at    TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_shifts_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE CASCADE,

    CONSTRAINT chk_shifts_opening_cash CHECK (opening_cash >= 0),
    CONSTRAINT chk_shifts_closing_cash CHECK (closing_cash IS NULL OR closing_cash >= 0),
    CONSTRAINT chk_shifts_times        CHECK (end_time IS NULL OR end_time > start_time)

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_shifts_user_status ON shifts (user_id, status);
CREATE INDEX idx_shifts_start_time  ON shifts (start_time);


-- ─────────────────────────────────────────────────────────────
-- 4.  transactions
-- ─────────────────────────────────────────────────────────────
--    One row per bill / customer-visit.
--    Lounge time-charge: arrival_time + departure_time auto-
--    populate a +₹250/hr surcharge calculated at bill close.
--    split_details JSON example: {"Cash": 200, "UPI": 178.00}
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
    id               INT       AUTO_INCREMENT PRIMARY KEY,
    user_id          INT       NOT NULL,
    shift_id         INT       NOT NULL,

    -- Monetary amounts; gross = pre-tax, net = gross + 5% GST
    total_gross      DECIMAL(10,2)   NOT NULL,
    total_net        DECIMAL(10,2)   NOT NULL,

    -- Lounge-time surcharge stored separately for BI transparency
    lounge_surcharge DECIMAL(10,2)   NOT NULL DEFAULT 0.00,

    -- Location & table
    location         ENUM('Indoor','Outdoor','Terrace','Garden','Lounge') NOT NULL,
    table_number     VARCHAR(50)             DEFAULT NULL,

    -- Lounge time-tracking
    arrival_time     DATETIME                DEFAULT NULL,
    departure_time   DATETIME                DEFAULT NULL,

    -- Order note entered by staff while billing
    custom_note      TEXT                    DEFAULT NULL,

    -- Payment
    payment_method   ENUM('Cash','UPI','Card','Split') NOT NULL,
    split_details    JSON                    DEFAULT NULL,

    -- QR-order flag (customer-initiated vs staff-initiated)
    is_qr_order      TINYINT(1)       NOT NULL DEFAULT 0,

    -- Status for the "Current Orders" queue
    status           ENUM('pending','completed','cancelled') NOT NULL DEFAULT 'pending',

    created_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                               ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_transactions_user
        FOREIGN KEY (user_id)  REFERENCES users  (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,

    CONSTRAINT fk_transactions_shift
        FOREIGN KEY (shift_id) REFERENCES shifts (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,

    CONSTRAINT chk_txn_gross         CHECK (total_gross       >= 0),
    CONSTRAINT chk_txn_net           CHECK (total_net         >= 0),
    CONSTRAINT chk_txn_surcharge     CHECK (lounge_surcharge  >= 0),
    CONSTRAINT chk_txn_lounge_times  CHECK (
        departure_time IS NULL
        OR arrival_time IS NULL
        OR departure_time > arrival_time
    ),
    -- Split details only when payment method is Split
    CONSTRAINT chk_txn_split         CHECK (
        payment_method = 'Split' OR split_details IS NULL
    )

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_txn_user_id    ON transactions (user_id);
CREATE INDEX idx_txn_shift_id   ON transactions (shift_id);
CREATE INDEX idx_txn_created_at ON transactions (created_at);
CREATE INDEX idx_txn_location   ON transactions (location);
CREATE INDEX idx_txn_status     ON transactions (status);


-- ─────────────────────────────────────────────────────────────
-- 5.  transaction_items
-- ─────────────────────────────────────────────────────────────
--    One row per menu-item per transaction.
--    unit_price is snapshotted at sale time so historical bills
--    remain accurate even after price changes.
--    modifiers JSON example: ["Oat Milk", "Extra Shot", "Less Sugar"]
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transaction_items (
    id               INT            AUTO_INCREMENT PRIMARY KEY,
    transaction_id   INT            NOT NULL,
    menu_item_id     INT            NOT NULL,
    quantity         INT            NOT NULL,
    unit_price       DECIMAL(10,2)  NOT NULL,   -- snapshot at sale time
    line_total       DECIMAL(10,2)  GENERATED ALWAYS AS (quantity * unit_price) STORED,
    modifiers        JSON                   DEFAULT NULL,

    CONSTRAINT fk_txn_items_transaction
        FOREIGN KEY (transaction_id) REFERENCES transactions (id)
        ON DELETE CASCADE ON UPDATE CASCADE,

    CONSTRAINT fk_txn_items_menu
        FOREIGN KEY (menu_item_id) REFERENCES menu_items (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,

    CONSTRAINT chk_ti_quantity   CHECK (quantity   > 0),
    CONSTRAINT chk_ti_unit_price CHECK (unit_price >= 0)

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ti_transaction_id ON transaction_items (transaction_id);
CREATE INDEX idx_ti_menu_item_id   ON transaction_items (menu_item_id);


-- ─────────────────────────────────────────────────────────────
-- 6.  model_metrics
-- ─────────────────────────────────────────────────────────────
--    Populated by the FastAPI AI service on every model reload.
--    The Admin panel reads the latest row per metric_name.
--    metric_name examples: 'R2_Score', 'MAE', 'RMSE'
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS model_metrics (
    id             INT            AUTO_INCREMENT PRIMARY KEY,
    metric_name    VARCHAR(100)   NOT NULL,
    metric_value   DECIMAL(10,4)  NOT NULL,
    model_version  VARCHAR(50)             DEFAULT NULL,
    calculated_at  TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_metrics_name ON model_metrics (metric_name);
