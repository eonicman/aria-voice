-- QuickChek Voice AI - Caller Memory Database Schema
-- Multi-tenant: supports multiple businesses

-- Businesses table (for multi-client support)
CREATE TABLE IF NOT EXISTS businesses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_code TEXT UNIQUE NOT NULL, -- 'qc', 'florist', 'church'
    business_name TEXT NOT NULL,
    business_type TEXT NOT NULL, -- 'cstore', 'florist', 'church', etc.
    phone_number TEXT NOT NULL,
    twilio_number TEXT,
    settings JSON,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Callers table (customers)
CREATE TABLE IF NOT EXISTS callers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone_hash TEXT NOT NULL, -- SHA256 hash of phone number
    phone_last4 TEXT, -- Last 4 digits for display
    business_id INTEGER NOT NULL,
    language TEXT DEFAULT 'en', -- 'en', 'es', etc.
    first_call_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_call_at DATETIME,
    total_calls INTEGER DEFAULT 0,
    preferences JSON, -- { "no_mayo": true, "favorite_items": [...] }
    rewards_number TEXT,
    rewards_points INTEGER DEFAULT 0,
    notes TEXT, -- Manual notes from staff
    FOREIGN KEY (business_id) REFERENCES businesses(id),
    UNIQUE(phone_hash, business_id)
);

-- Call history
CREATE TABLE IF NOT EXISTS calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    caller_id INTEGER NOT NULL,
    business_id INTEGER NOT NULL,
    call_sid TEXT UNIQUE, -- Twilio call SID
    agent_id TEXT NOT NULL, -- 'agent-qc-en', 'agent-qc-es', etc.
    started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    ended_at DATETIME,
    duration_seconds INTEGER,
    intent TEXT, -- 'order', 'hours', 'directions', etc.
    items_ordered JSON, -- ["turkey club", "coffee"]
    outcome TEXT, -- 'completed', 'transferred', 'abandoned'
    sentiment TEXT, -- 'positive', 'neutral', 'negative'
    recording_url TEXT,
    transcript TEXT,
    FOREIGN KEY (caller_id) REFERENCES callers(id),
    FOREIGN KEY (business_id) REFERENCES businesses(id)
);

-- Orders (for order tracking)
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    caller_id INTEGER NOT NULL,
    business_id INTEGER NOT NULL,
    call_id INTEGER,
    order_details JSON NOT NULL, -- { items: [...], total: 12.99 }
    status TEXT DEFAULT 'pending', -- 'pending', 'ready', 'picked_up', 'cancelled'
    pickup_time DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    FOREIGN KEY (caller_id) REFERENCES callers(id),
    FOREIGN KEY (business_id) REFERENCES businesses(id),
    FOREIGN KEY (call_id) REFERENCES calls(id)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_callers_phone_business ON callers(phone_hash, business_id);
CREATE INDEX IF NOT EXISTS idx_calls_caller ON calls(caller_id);
CREATE INDEX IF NOT EXISTS idx_calls_business ON calls(business_id);
CREATE INDEX IF NOT EXISTS idx_orders_caller ON orders(caller_id);

-- Insert sample businesses
INSERT OR IGNORE INTO businesses (business_code, business_name, business_type, phone_number) VALUES
    ('qc', 'QuickChek Store 167', 'cstore', '+1201-754-5213'),
    ('florist', 'Wayne Florist', 'florist', '+1201-555-0123');
