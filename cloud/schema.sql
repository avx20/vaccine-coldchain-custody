-- ==============================================================================
-- COMP3025 Final Year Project: Supabase / PostgreSQL Cloud Database Schema
-- Verifiable Offline Custody Transfer for Vaccine Cold-Chain Logistics
-- Student: Abdurrahman Bin Milhan (20590645) | Supervisor: Dr. Kweh Yeah Lun
-- ==============================================================================

-- 1. VACCINE CARTONS TABLE
-- Tracks the central state of physical vaccine cartons.
CREATE TABLE IF NOT EXISTS boxes (
    box_id TEXT PRIMARY KEY,                       -- e.g. "VAX-PEN-7788-MY" (UUIDv4 or Barcode)
    vaccine_type TEXT NOT NULL,                   -- e.g. "Pentavalent (DTP-HepB-Hib)"
    batch_number TEXT NOT NULL,                   -- Manufacturer batch code
    min_temp_celsius NUMERIC(4,2) DEFAULT 2.00,    -- Safe lower temperature limit
    max_temp_celsius NUMERIC(4,2) DEFAULT 8.00,    -- Safe upper temperature limit
    current_custodian_id TEXT NOT NULL,           -- Device ID currently holding exclusive lease
    lease_status TEXT NOT NULL CHECK (
        lease_status IN ('ACTIVE', 'TRANSFER_PENDING', 'TRANSFERRED', 'DISPUTED')
    ),
    last_block_height INTEGER NOT NULL DEFAULT 0,  -- Height of latest confirmed block
    last_block_hash TEXT NOT NULL,                 -- SHA-256 hash of latest confirmed block
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. CUSTODY BLOCKS TABLE (APPEND-ONLY LEDGER)
-- Immutable cryptographic ledger recording every custody handover.
CREATE TABLE IF NOT EXISTS custody_blocks (
    id BIGSERIAL PRIMARY KEY,
    box_id TEXT NOT NULL REFERENCES boxes(box_id) ON DELETE CASCADE,
    block_height INTEGER NOT NULL,                 -- 0 for Genesis, 1 for Handover 1, etc.
    previous_block_hash TEXT NOT NULL,             -- SHA-256 of the prior block (chain link)
    block_hash TEXT NOT NULL UNIQUE,               -- SHA-256 hash of this complete block
    from_custodian_id TEXT NOT NULL,               -- Sender device ID (e.g. Driver)
    to_custodian_id TEXT NOT NULL,                 -- Receiver device ID (e.g. Clinic)
    temperature_celsius NUMERIC(4,2) NOT NULL,     -- Handover temperature
    is_excursion BOOLEAN NOT NULL DEFAULT FALSE,   -- TRUE if temp < 2.0C or temp > 8.0C
    driver_signature TEXT NOT NULL,                -- 64-byte Ed25519 signature from Driver
    clinic_signature TEXT,                         -- 64-byte Ed25519 countersignature from Clinic
    handover_timestamp BIGINT NOT NULL,            -- Unix timestamp of physical handover
    synced_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(), -- When phone reconnected and uploaded
    verified_by_cloud BOOLEAN NOT NULL DEFAULT FALSE, -- Server cryptographic validation pass
    UNIQUE(box_id, block_height)                  -- Prevents sequential block collisions
);

-- 3. AUDIT DISPUTES TABLE (FORK & ANOMALY DETECTION)
-- Flags security violations, invalid mathematical signatures, or double-transfer forks.
CREATE TABLE IF NOT EXISTS disputes (
    dispute_id BIGSERIAL PRIMARY KEY,
    box_id TEXT NOT NULL REFERENCES boxes(box_id),
    dispute_type TEXT NOT NULL CHECK (
        dispute_type IN (
            'DOUBLE_TRANSFER_FORK',    -- Driver signed over same box to two clinics
            'INVALID_SIGNATURE',       -- Tampered cryptographic signature
            'CHAIN_HASH_BROKEN',       -- Block hash does not match previous block
            'STALE_NONCE_REPLAY'       -- Replay attack detected on upload
        )
    ),
    accused_custodian_id TEXT NOT NULL,
    attempted_block_height INTEGER NOT NULL,
    conflicting_block_hash TEXT NOT NULL,
    details TEXT NOT NULL,
    resolved BOOLEAN NOT NULL DEFAULT FALSE,
    detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. TEMPERATURE TELEMETRY LOGS
-- Complete time-series history of refrigerator temperatures along the route.
CREATE TABLE IF NOT EXISTS temperature_telemetry (
    id BIGSERIAL PRIMARY KEY,
    box_id TEXT NOT NULL REFERENCES boxes(box_id) ON DELETE CASCADE,
    sensor_id TEXT NOT NULL,
    celsius NUMERIC(4,2) NOT NULL,
    is_excursion BOOLEAN NOT NULL DEFAULT FALSE,
    recorded_at BIGINT NOT NULL,
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for ultra-fast dashboard queries
CREATE INDEX IF NOT EXISTS idx_boxes_custodian ON boxes(current_custodian_id);
CREATE INDEX IF NOT EXISTS idx_custody_box ON custody_blocks(box_id, block_height);
CREATE INDEX IF NOT EXISTS idx_disputes_box ON disputes(box_id);
