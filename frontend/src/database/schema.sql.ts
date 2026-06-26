export const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS local_tasks (
    id TEXT PRIMARY KEY,
    issue_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL,
    status TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    checklist TEXT, -- JSON array of checklist items
    version INTEGER NOT NULL DEFAULT 1,
    assigned_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS local_task_events (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    previous_status TEXT,
    current_status TEXT,
    notes TEXT,
    latitude REAL,
    longitude REAL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(task_id) REFERENCES local_tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pending_operations (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    operation_type TEXT NOT NULL, -- 'CHECK_IN', 'UPDATE_STATUS', 'SUBMIT_CHECKLIST'
    payload TEXT NOT NULL, -- JSON string of operation payload
    status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'PROCESSING', 'FAILED'
    retry_count INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    idempotency_key TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pending_media_uploads (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    local_file_path TEXT NOT NULL,
    tag TEXT NOT NULL, -- 'BEFORE', 'AFTER', 'SUPPORTING'
    latitude REAL,
    longitude REAL,
    status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'UPLOADING', 'FAILED'
    retry_count INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
`;
