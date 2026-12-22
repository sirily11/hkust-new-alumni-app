-- Core settings and static content
CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS supported_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT NOT NULL,
    version TEXT NOT NULL,
    host TEXT NOT NULL,
    UNIQUE(platform, version)
);

CREATE TABLE IF NOT EXISTS home_icons (
    type TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- Assets & discovery
CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    file_type TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS onboarding_screens (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    asset_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS news (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    display_date TEXT NOT NULL,
    asset_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS highlights (
    id TEXT PRIMARY KEY,
    location TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    display_date TEXT NOT NULL,
    asset_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS transit_schedules (
    id TEXT PRIMARY KEY,
    route_json TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sis_countries (
    country_code TEXT PRIMARY KEY,
    country_name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- Users, sessions, devices, and OAuth/CAS codes
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    emplid TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    preferred_email TEXT NOT NULL DEFAULT '',
    mobile_country TEXT NOT NULL DEFAULT '852',
    mobile_number TEXT NOT NULL DEFAULT '',
    mailing_address_1 TEXT NOT NULL DEFAULT '',
    mailing_address_2 TEXT NOT NULL DEFAULT '',
    mailing_address_3 TEXT NOT NULL DEFAULT '',
    mailing_address_4 TEXT NOT NULL DEFAULT '',
    mailing_address_country TEXT NOT NULL DEFAULT 'HK',
    mailing_address_state TEXT NOT NULL DEFAULT '',
    postal_code TEXT NOT NULL DEFAULT '',
    current_location_country TEXT NOT NULL DEFAULT 'HK',
    current_location_state TEXT NOT NULL DEFAULT '',
    current_location_city TEXT NOT NULL DEFAULT 'Hong Kong',
    barcode TEXT NOT NULL DEFAULT '',
    photo TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    device_id TEXT NOT NULL DEFAULT '',
    device_name TEXT NOT NULL DEFAULT '',
    platform TEXT NOT NULL DEFAULT '',
    push_token TEXT NOT NULL DEFAULT '',
    expires_at INTEGER NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS auth_codes (
    code TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT '',
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_devices (
    user_id TEXT NOT NULL,
    device_id TEXT NOT NULL,
    device_name TEXT NOT NULL DEFAULT '',
    platform TEXT NOT NULL DEFAULT '',
    push_token TEXT NOT NULL DEFAULT '',
    updated_at INTEGER NOT NULL,
    PRIMARY KEY(user_id, device_id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_ecards (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    service_code TEXT NOT NULL,
    service_name TEXT NOT NULL,
    ecard_html TEXT NOT NULL,
    card_name TEXT NOT NULL,
    card_description TEXT NOT NULL,
    code TEXT NOT NULL,
    code_type TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Events, pricing, registrations, and transactions
CREATE TABLE IF NOT EXISTS payment_methods (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    scope TEXT NOT NULL DEFAULT 'all',
    enabled INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'internal',
    url TEXT NOT NULL DEFAULT '',
    event_start_date TEXT NOT NULL,
    event_end_date TEXT NOT NULL,
    deadline_date TEXT NOT NULL,
    remaining_quota INTEGER NOT NULL DEFAULT 0,
    show_quota_left INTEGER NOT NULL DEFAULT 1,
    allow_waiting_list INTEGER NOT NULL DEFAULT 0,
    asset_id TEXT NOT NULL DEFAULT '',
    max_guest_num INTEGER NOT NULL DEFAULT 2,
    user_types_json TEXT NOT NULL DEFAULT '[]',
    form_fields_json TEXT NOT NULL DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS event_price_groups (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    name TEXT NOT NULL,
    min_person INTEGER NOT NULL DEFAULT 1,
    prices_json TEXT NOT NULL DEFAULT '[]',
    FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS event_registrations (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    status TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'none',
    payment_method TEXT NOT NULL DEFAULT '',
    tickets_json TEXT NOT NULL DEFAULT '[]',
    participants_json TEXT NOT NULL DEFAULT '[]',
    field_values_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    registration_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    status TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT '',
    redirect_url TEXT NOT NULL DEFAULT '',
    jsup_order_str TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(registration_id) REFERENCES event_registrations(id) ON DELETE CASCADE,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Savings: coupons, alumni offers, campus offers
CREATE TABLE IF NOT EXISTS coupons (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    merchant_name TEXT NOT NULL,
    publish_end_date TEXT NOT NULL,
    asset_id TEXT NOT NULL DEFAULT '',
    code TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS coupon_redemptions (
    user_id TEXT NOT NULL,
    coupon_id TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    status TEXT NOT NULL,
    used_at TEXT NOT NULL,
    PRIMARY KEY(user_id, coupon_id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(coupon_id) REFERENCES coupons(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS offers (
    id TEXT PRIMARY KEY,
    offer_type TEXT NOT NULL, -- 'alumni' or 'campus'
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    thumbnail TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    priority INTEGER NOT NULL DEFAULT 0,
    detail_json TEXT NOT NULL DEFAULT '{}',
    keywords TEXT NOT NULL DEFAULT ''
);

-- Jobs
CREATE TABLE IF NOT EXISTS jobs (
    o_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    company_name TEXT NOT NULL,
    company_detail TEXT NOT NULL,
    referred INTEGER NOT NULL DEFAULT 0,
    close_date TEXT NOT NULL DEFAULT '',
    post_date TEXT NOT NULL,
    industry TEXT NOT NULL,
    category_json TEXT NOT NULL DEFAULT '[]',
    requirement TEXT NOT NULL,
    job_info_json TEXT NOT NULL DEFAULT '[]',
    highlight_value TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- Facilities Booking System (FBS)
CREATE TABLE IF NOT EXISTS facility_types (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS facilities (
    id TEXT PRIMARY KEY,
    facility_type_id TEXT NOT NULL,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(facility_type_id) REFERENCES facility_types(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS facility_bookings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    facility_id TEXT NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed',
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(facility_id) REFERENCES facilities(id) ON DELETE CASCADE
);

-- Notifications, popups, push settings
CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'sent',
    notif_type TEXT NOT NULL DEFAULT 'push',
    category TEXT NOT NULL DEFAULT 'news',
    data_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    read_at TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS popups (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    asset_id TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS popup_reads (
    user_id TEXT NOT NULL,
    popup_id TEXT NOT NULL,
    read_at TEXT NOT NULL,
    PRIMARY KEY(user_id, popup_id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(popup_id) REFERENCES popups(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS push_notification_settings (
    id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(user_id, id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    sub_type TEXT NOT NULL, -- 'library', 'sports', 'alumni_association'
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    has_subscription INTEGER NOT NULL DEFAULT 0,
    can_subscribe INTEGER NOT NULL DEFAULT 1,
    subscription_status_name TEXT NOT NULL DEFAULT 'Inactive',
    subscription_expiry_date TEXT NOT NULL DEFAULT '',
    application_method TEXT NOT NULL DEFAULT 'app',
    application_extenral_url TEXT NOT NULL DEFAULT '',
    apply_type TEXT NOT NULL DEFAULT 'New',
    photo TEXT NOT NULL DEFAULT '',
    application_service_description TEXT NOT NULL DEFAULT '',
    application_fee_description TEXT NOT NULL DEFAULT '',
    application_discount_description TEXT NOT NULL DEFAULT '',
    application_confirmation_description TEXT NOT NULL DEFAULT '',
    term_condition_url TEXT NOT NULL DEFAULT '',
    fee_amount REAL NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS subscription_invoices (
    invoice_number TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    subscription_id TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    redirect_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    verified_at TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE
);

-- Donations
CREATE TABLE IF NOT EXISTS donation_projects (
    id TEXT PRIMARY KEY,
    title_en TEXT NOT NULL,
    title_zh TEXT NOT NULL,
    summary_en TEXT NOT NULL,
    summary_zh TEXT NOT NULL,
    html_en TEXT NOT NULL,
    html_zh TEXT NOT NULL,
    target_amount REAL NOT NULL DEFAULT 0,
    raised_amount REAL NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- Parking privileges
CREATE TABLE IF NOT EXISTS parking_privileges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    use_start_date TEXT NOT NULL,
    use_end_date TEXT NOT NULL,
    code_type TEXT NOT NULL,
    code TEXT NOT NULL,
    used_at TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Wallet & WalletReader tables
CREATE TABLE IF NOT EXISTS wallet_cards (
    user_id TEXT NOT NULL,
    card_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    valid_until TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    code TEXT NOT NULL DEFAULT '',
    code_type TEXT NOT NULL DEFAULT '',
    code_expires INTEGER NOT NULL DEFAULT 0,
    privileges_json TEXT NOT NULL DEFAULT '{}',
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(user_id, card_id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wallet_entrances (
    id TEXT PRIMARY KEY,
    service TEXT NOT NULL,
    entrance TEXT NOT NULL,
    allow_reusable INTEGER NOT NULL DEFAULT 1,
    single_use INTEGER NOT NULL DEFAULT 0,
    methods_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS wallet_passes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    card_id TEXT NOT NULL,
    method TEXT NOT NULL,
    status TEXT NOT NULL,
    secret_hex TEXT NOT NULL,
    lookup_hash TEXT UNIQUE,
    period INTEGER NOT NULL DEFAULT 30,
    device TEXT NOT NULL DEFAULT '',
    changed_at INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wallet_readers (
    token_hash TEXT PRIMARY KEY,
    reader_id TEXT NOT NULL,
    service TEXT NOT NULL,
    entrance TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_scans (
    pass_id TEXT NOT NULL,
    service TEXT NOT NULL,
    tick INTEGER NOT NULL,
    PRIMARY KEY(pass_id, service, tick)
);

CREATE TABLE IF NOT EXISTS wallet_events (
    reader_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    service TEXT NOT NULL,
    allowed INTEGER NOT NULL,
    received_at INTEGER NOT NULL,
    PRIMARY KEY(reader_id, event_id)
);
