ALTER TYPE appointment_status_enum ADD VALUE IF NOT EXISTS 'missed';
ALTER TYPE slot_status_enum ADD VALUE IF NOT EXISTS 'missed';
ALTER TYPE slot_status_enum ADD VALUE IF NOT EXISTS 'completed';
ALTER TYPE report_category_enum ADD VALUE IF NOT EXISTS 'discharge';
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "latitude" NUMERIC(10, 7);
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "longitude" NUMERIC(10, 7);
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "experience" INTEGER;
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "rating" NUMERIC(3, 2);
-- ============================================================================
-- MediRaksha: Standing OPD Shifts, Token Queue & Live Ward-Round Pause Migration
-- Target: Aiven PostgreSQL (Idempotent — safe to run multiple times)
-- ============================================================================

-- 1. Extend appointment_status_enum with live queue statuses
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'appointment_status_enum') THEN
        ALTER TYPE appointment_status_enum ADD VALUE IF NOT EXISTS 'in_progress';
        ALTER TYPE appointment_status_enum ADD VALUE IF NOT EXISTS 'on_hold';
    END IF;
END $$;

-- 2. Add live OPD status & rolling schedule config to "Doctor"
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "opdStatus" VARCHAR DEFAULT 'normal';
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "opdDelayMinutes" INTEGER DEFAULT 0;
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "opdPausedAt" TIMESTAMP;
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "opdStatusDate" DATE;
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "opdNote" TEXT;
ALTER TABLE "Doctor" ADD COLUMN IF NOT EXISTS "rollingDaysAhead" INTEGER DEFAULT 14;

-- 3. Add Expo Push Notification token to "User"
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "expoPushToken" VARCHAR;

-- 4. Add token & multi-location metadata to "Slot" (nullable, backward-compatible)
ALTER TABLE "Slot" ADD COLUMN IF NOT EXISTS "mode" VARCHAR DEFAULT 'slot';
ALTER TABLE "Slot" ADD COLUMN IF NOT EXISTS "tokenNumber" INTEGER;
ALTER TABLE "Slot" ADD COLUMN IF NOT EXISTS "sessionLabel" VARCHAR;
ALTER TABLE "Slot" ADD COLUMN IF NOT EXISTS "locationName" VARCHAR;

-- 5. Copy token & location metadata onto "Appointment" at booking time
ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "tokenNumber" INTEGER;
ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "sessionLabel" VARCHAR;
ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "locationName" VARCHAR;

-- 6. Standing weekly split-shift template table
CREATE TABLE IF NOT EXISTS "DoctorShift" (
    "id" SERIAL PRIMARY KEY,
    "doctorId" INTEGER NOT NULL,
    "dayOfWeek" INTEGER NOT NULL CHECK ("dayOfWeek" BETWEEN 0 AND 6),
    "startTime" TIME NOT NULL,
    "endTime" TIME NOT NULL,
    "slotDurationMinutes" INTEGER DEFAULT 15,
    "mode" VARCHAR DEFAULT 'slot',           -- 'slot' | 'token'
    "maxTokens" INTEGER,                     -- used when mode = 'token'
    "sessionLabel" VARCHAR,                  -- e.g. 'Morning OPD', 'Evening Clinic'
    "locationName" VARCHAR,                  -- supports multi-hospital doctors
    "isActive" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Exception-only leave / block-out dates table
CREATE TABLE IF NOT EXISTS "DoctorLeave" (
    "id" SERIAL PRIMARY KEY,
    "doctorId" INTEGER NOT NULL,
    "leaveDate" DATE NOT NULL,
    "reason" VARCHAR,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE ("doctorId", "leaveDate")
);

-- 8. Performance indexes for fast Aiven queries & live queue counts
CREATE INDEX IF NOT EXISTS idx_slot_doc_date_status
    ON "Slot" ("doctorId", "bookingDate", "status");

CREATE INDEX IF NOT EXISTS idx_appt_doc_date_status
    ON "Appointment" ("doctorId", "appointmentDate", "status");

CREATE INDEX IF NOT EXISTS idx_shift_doc_active
    ON "DoctorShift" ("doctorId", "isActive");

CREATE TABLE IF NOT EXISTS "Emergency" (
    "id" SERIAL PRIMARY KEY,
    "emergencyId" VARCHAR UNIQUE NOT NULL,
    "userId" INTEGER NOT NULL,
    "userRole" VARCHAR DEFAULT 'user',
    "latitude" NUMERIC(10, 7) NOT NULL,
    "longitude" NUMERIC(10, 7) NOT NULL,
    "locationAccuracy" NUMERIC(8, 2),
    "emergencyToken" VARCHAR UNIQUE NOT NULL,
    "tokenExpiresAt" TIMESTAMP NOT NULL,
    "qrPayload" TEXT NOT NULL,
    "status" VARCHAR DEFAULT 'active',
    "familyNotificationsQueued" INTEGER DEFAULT 0,
    "resolvedAt" TIMESTAMP,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_emergency_user ON "Emergency" ("userId", "created_at" DESC);
CREATE TABLE IF NOT EXISTS "AppointmentReport" (
    "id" SERIAL PRIMARY KEY,
    "appointmentId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "fileName" VARCHAR NOT NULL,
    "fileUrl" VARCHAR,
    "fileData" TEXT,
    "fileSize" INTEGER,
    "mimeType" VARCHAR,
    "uploaded_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "Disease" ADD COLUMN IF NOT EXISTS common_name VARCHAR, ADD COLUMN IF NOT EXISTS category VARCHAR, ADD COLUMN IF NOT EXISTS risk_level VARCHAR, ADD COLUMN IF NOT EXISTS transmission VARCHAR, ADD COLUMN IF NOT EXISTS description TEXT;
-- Mobile Messaging & Activity Tables
CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    sender_id VARCHAR(50),
    receiver_id VARCHAR(50),
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activities (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50),
    description TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS diagnoses (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50),
    symptoms TEXT NOT NULL,
    result JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS report_analyses (
    id SERIAL PRIMARY KEY,
    report_id VARCHAR(50),
    requested_by VARCHAR(50),
    result JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
