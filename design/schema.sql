-- ============================================================================
-- MEDIRAKSHA — FULL DATABASE SCHEMA (medi-connect-development branch)
-- Consolidated from: db.sql, hospital_intelligence_migration.sql, plus the
-- Records/Collections/Reviews tables the backend controllers require but that
-- were never migrated anywhere (this was the deploy-time "table issues" bug —
-- recordsController.js/collectionsController.js/tagsController.js/reviewController.js
-- query "Collection", "CollectionRecord", "ReportConnection", "ReportTagAssignment",
-- "RecordTag", "RecordActivity", "PatientSummary", "Reviews", and several extra
-- columns on "Report", none of which existed in any .sql file in this repo).
--
-- Every statement here is idempotent — safe to run against a fresh database
-- OR an existing one that already has some of these tables/columns.
--
-- Run: psql -U <username> -d <dbname> -f schema.sql
-- Then seed dummy data with:  psql -U <username> -d <dbname> -f seed.sql
-- ============================================================================


-- ============================================================================
-- 1. ENUM TYPES
-- ============================================================================

DO $$ BEGIN
  CREATE TYPE gender_enum AS ENUM ('male', 'female', 'other');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE appointment_status_enum AS ENUM ('pending', 'confirmed', 'cancelled', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE slot_status_enum AS ENUM ('available', 'booked', 'blocked');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 'discharge' is used by recordsController.js's ALLOWED_CAT but was missing
-- from the original enum — this silently broke every "discharge" record upload.
DO $$ BEGIN
  CREATE TYPE report_category_enum AS ENUM ('lab', 'prescription', 'scan', 'discharge', 'other');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE report_category_enum ADD VALUE IF NOT EXISTS 'discharge';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE hospital_type_enum AS ENUM (
    'MULTISPECIALITY',
    'GOVERNMENT',
    'PRIVATE',
    'TRAUMA_CENTER',
    'CARDIAC_CENTER',
    'CHILDREN_HOSPITAL'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE facility_type_enum AS ENUM (
    'ICU',
    'VENTILATOR',
    'TRAUMA_CENTER',
    'CT_SCAN',
    'MRI',
    'BLOOD_BANK',
    'EMERGENCY_OT',
    'CARDIOLOGY',
    'NEUROLOGY',
    'ORTHOPEDICS',
    'PEDIATRICS',
    'MATERNITY',
    'DIALYSIS',
    'ONCOLOGY',
    'PHARMACY'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE user_role_enum AS ENUM (
    'USER',
    'HOSPITAL_ADMIN',
    'OPERATIONS_TEAM',
    'SUPER_ADMIN'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


-- ============================================================================
-- 2. CORE MEDIRAKSHA TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS "Doctor" (
    "id" SERIAL PRIMARY KEY,
    "name" VARCHAR NOT NULL,
    "email" VARCHAR UNIQUE NOT NULL,
    "number" VARCHAR,
    "age" INTEGER,
    "gender" gender_enum,
    hospital VARCHAR,
    "speciality" VARCHAR,
    "password" VARCHAR NOT NULL,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "User" (
    "id" SERIAL PRIMARY KEY,
    "name" VARCHAR NOT NULL,
    "email" VARCHAR UNIQUE NOT NULL,
    "number" VARCHAR,
    "age" INTEGER,
    "gender" gender_enum,
    "registeredDoctorId" INTEGER,
    "password" VARCHAR NOT NULL,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- RBAC role, used by hospitalIntelligenceRoutes.js's admin guard (roleAuth.js)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS role user_role_enum DEFAULT 'USER';

CREATE TABLE IF NOT EXISTS "Slot" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER,
    "doctorId" INTEGER NOT NULL,
    "bookingDate" DATE NOT NULL,
    "slotTime" TIME NOT NULL DEFAULT '09:00',
    "status" slot_status_enum DEFAULT 'available',
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Appointment" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "doctorId" INTEGER NOT NULL,
    "slotId" INTEGER NOT NULL,
    "requestGroupId" INTEGER,
    "slotTime" TIME,
    "appointmentDate" DATE NOT NULL,
    "reasonOfAppointment" VARCHAR,
    "status" appointment_status_enum DEFAULT 'pending',
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Report Table — base columns (original upload feature: uploadController.js,
-- doctorReportController.js, doctorMeetingController.js).
CREATE TABLE IF NOT EXISTS "Report" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "uploadedBy" VARCHAR,
    "doctorId" INTEGER,
    "title" VARCHAR NOT NULL,
    "category" report_category_enum,
    "fileSize" INTEGER,
    "fileData" TEXT,
    "mimeType" VARCHAR,
    "visibility" VARCHAR,
    "originalFileName" VARCHAR,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Report Table — extension columns needed by the Records/Collections feature
-- (recordsController.js, collectionsController.js, tagsController.js). These
-- were missing from every migration file — this is the deploy-breaking gap.
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "recordId" VARCHAR;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "doctorName" VARCHAR;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "specialization" VARCHAR;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "hospital" VARCHAR;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "visitDate" DATE;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "isImportant" BOOLEAN DEFAULT FALSE;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "isArchived" BOOLEAN DEFAULT FALSE;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "isPinned" BOOLEAN DEFAULT FALSE;
-- "visibility" is now private/shared only; emergency access is its own flag
-- so a report can be shared-with-doctor AND emergency-accessible independently.
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "emergencyAccess" BOOLEAN DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS "Hospital" (
    "id" SERIAL PRIMARY KEY,
    "name" VARCHAR NOT NULL,
    "doctorId" INTEGER,
    "bed" INTEGER,
    "room" INTEGER,
    "oxygenCylinder" INTEGER,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "BedBooking" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "hospitalId" INTEGER,
    "hospitalPlaceId" VARCHAR,
    "hospitalName" VARCHAR NOT NULL,
    "bedsRequested" INTEGER NOT NULL DEFAULT 1,
    "contactName" VARCHAR,
    "contactNumber" VARCHAR,
    "notes" VARCHAR,
    "status" VARCHAR NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Disease" (
    "id" SERIAL PRIMARY KEY,
    "code" INTEGER UNIQUE,
    "name" VARCHAR NOT NULL,
    "symtom" VARCHAR,
    "solution" VARCHAR,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- ============================================================================
-- 3. RECORDS / COLLECTIONS / TAGS
-- Backs recordsController.js, collectionsController.js, tagsController.js.
-- ============================================================================

CREATE TABLE IF NOT EXISTS "RecordTag" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "color" VARCHAR(20),
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recordtag_user ON "RecordTag"("userId");

CREATE TABLE IF NOT EXISTS "ReportTagAssignment" (
    "id" SERIAL PRIMARY KEY,
    "reportId" INTEGER NOT NULL REFERENCES "Report"("id") ON DELETE CASCADE,
    "tagId" INTEGER NOT NULL REFERENCES "RecordTag"("id") ON DELETE CASCADE,
    UNIQUE("reportId", "tagId")
);

CREATE INDEX IF NOT EXISTS idx_reporttag_report ON "ReportTagAssignment"("reportId");
CREATE INDEX IF NOT EXISTS idx_reporttag_tag    ON "ReportTagAssignment"("tagId");

CREATE TABLE IF NOT EXISTS "ReportConnection" (
    "id" SERIAL PRIMARY KEY,
    "sourceReportId" INTEGER NOT NULL REFERENCES "Report"("id") ON DELETE CASCADE,
    "targetReportId" INTEGER NOT NULL REFERENCES "Report"("id") ON DELETE CASCADE,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("sourceReportId", "targetReportId")
);

CREATE INDEX IF NOT EXISTS idx_reportconn_source ON "ReportConnection"("sourceReportId");
CREATE INDEX IF NOT EXISTS idx_reportconn_target ON "ReportConnection"("targetReportId");

CREATE TABLE IF NOT EXISTS "RecordActivity" (
    "id" SERIAL PRIMARY KEY,
    "reportId" INTEGER NOT NULL REFERENCES "Report"("id") ON DELETE CASCADE,
    "userId" INTEGER NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "detail" VARCHAR,
    "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recordactivity_report ON "RecordActivity"("reportId");

CREATE TABLE IF NOT EXISTS "Collection" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "name" VARCHAR NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE "Collection" ADD COLUMN IF NOT EXISTS "isImportant" BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_collection_user ON "Collection"("userId");

CREATE TABLE IF NOT EXISTS "CollectionRecord" (
    "id" SERIAL PRIMARY KEY,
    "collectionId" INTEGER NOT NULL REFERENCES "Collection"("id") ON DELETE CASCADE,
    "reportId" INTEGER NOT NULL REFERENCES "Report"("id") ON DELETE CASCADE,
    "addedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("collectionId", "reportId")
);

CREATE INDEX IF NOT EXISTS idx_collectionrecord_collection ON "CollectionRecord"("collectionId");
CREATE INDEX IF NOT EXISTS idx_collectionrecord_report     ON "CollectionRecord"("reportId");

CREATE TABLE IF NOT EXISTS "PatientSummary" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL UNIQUE,
    "bloodGroup" VARCHAR(10),
    "knownConditions" TEXT,
    "allergies" TEXT,
    "emergencyContact" VARCHAR,
    "healthRemarks" TEXT,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- ============================================================================
-- 4. REVIEWS
-- Backs reviewController.js (which previously self-created this table on every
-- request via a runtime CREATE TABLE IF NOT EXISTS — moved here so it happens
-- once, at migration time, instead of on the request path).
-- ============================================================================

CREATE TABLE IF NOT EXISTS "Reviews" (
    "id" SERIAL PRIMARY KEY,
    "entityType" VARCHAR(20) NOT NULL CHECK ("entityType" IN ('hospital','doctor')),
    "entityId"   INTEGER,
    "rating"     SMALLINT NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
    "reviewText" TEXT,
    "authorName" VARCHAR(120) NOT NULL DEFAULT 'Anonymous',
    "userId"     INTEGER,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reviews_entity ON "Reviews"("entityType", "entityId");


-- ============================================================================
-- 5. HOSPITAL INTELLIGENCE TABLES (hospitals / hospital_facilities / hospital_departments)
-- Shared foundation used by MediConnect (hospitalIntelligenceController.js).
-- ============================================================================

CREATE TABLE IF NOT EXISTS hospitals (
  id                SERIAL PRIMARY KEY,
  hospital_code     VARCHAR(20) UNIQUE,
  hospital_name     VARCHAR(255) NOT NULL,
  hospital_type     hospital_type_enum NOT NULL DEFAULT 'PRIVATE',
  address           TEXT,
  city              VARCHAR(100),
  state             VARCHAR(100),
  country           VARCHAR(100) DEFAULT 'India',
  pincode           VARCHAR(10),
  latitude          NUMERIC(10, 8) NOT NULL,
  longitude         NUMERIC(11, 8) NOT NULL,
  phone             VARCHAR(20),
  email             VARCHAR(255),
  website           VARCHAR(500),
  -- rating: 0.00–5.00, community / external review score
  rating            NUMERIC(3, 2) DEFAULT 0.00 CHECK (rating >= 0 AND rating <= 5),
  -- reliability_score: 0–100, internal ops score (response time, data accuracy, etc.)
  reliability_score NUMERIC(5, 2) DEFAULT 100.00 CHECK (reliability_score >= 0 AND reliability_score <= 100),
  is_active         BOOLEAN DEFAULT TRUE,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Composite index used for bounding-box pre-filter in Haversine geospatial queries
CREATE INDEX IF NOT EXISTS idx_hospitals_coordinates ON hospitals(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_hospitals_city        ON hospitals(LOWER(city));
CREATE INDEX IF NOT EXISTS idx_hospitals_type        ON hospitals(hospital_type);
CREATE INDEX IF NOT EXISTS idx_hospitals_active      ON hospitals(is_active);

-- One row per capability per hospital. facility_code is the stable machine key.
CREATE TABLE IF NOT EXISTS hospital_facilities (
  id            SERIAL PRIMARY KEY,
  hospital_id   INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  facility_code VARCHAR(50) NOT NULL,
  facility_name VARCHAR(100) NOT NULL,
  facility_type facility_type_enum NOT NULL,
  is_available  BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(hospital_id, facility_code)
);

CREATE INDEX IF NOT EXISTS idx_hospital_facilities_hospital_id ON hospital_facilities(hospital_id);
CREATE INDEX IF NOT EXISTS idx_hospital_facilities_type        ON hospital_facilities(facility_type);
CREATE INDEX IF NOT EXISTS idx_hospital_facilities_available   ON hospital_facilities(is_available);

CREATE TABLE IF NOT EXISTS hospital_departments (
  id              SERIAL PRIMARY KEY,
  hospital_id     INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  department_name VARCHAR(100) NOT NULL,
  is_active       BOOLEAN DEFAULT TRUE,
  UNIQUE(hospital_id, department_name)
);

CREATE INDEX IF NOT EXISTS idx_hospital_departments_hospital_id ON hospital_departments(hospital_id);

CREATE TABLE IF NOT EXISTS hospital_contacts (
  id            SERIAL PRIMARY KEY,
  hospital_id   INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  contact_name  VARCHAR(100),
  designation   VARCHAR(100),
  phone         VARCHAR(20),
  email         VARCHAR(255)
);

CREATE INDEX IF NOT EXISTS idx_hospital_contacts_hospital_id ON hospital_contacts(hospital_id);

-- Tracks all hospital master data mutations (create/update/delete via the
-- HOSPITAL_ADMIN-guarded routes in hospitalIntelligenceRoutes.js).
CREATE TABLE IF NOT EXISTS hospital_admin_audit_logs (
  id          SERIAL PRIMARY KEY,
  hospital_id INTEGER REFERENCES hospitals(id) ON DELETE SET NULL,
  actor_id    INTEGER,
  actor_type  VARCHAR(50) DEFAULT 'user',
  action      VARCHAR(100) NOT NULL,
  metadata    JSONB DEFAULT '{}',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_hosp_audit_hospital  ON hospital_admin_audit_logs(hospital_id);
CREATE INDEX IF NOT EXISTS idx_hosp_audit_created   ON hospital_admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hosp_audit_actor     ON hospital_admin_audit_logs(actor_id);

-- ============================================================================
-- HEALTHHUB (Health Library) — replaces the legacy "Disease" table/feature.
-- Idempotent: safe to run repeatedly. The legacy "Disease" table is left
-- untouched (no data is removed).
-- Applied automatically at server start by src/services/healthhub/healthhubSetup.js
-- and mirrored in init.sql / design/schema.sql for fresh Docker databases.
-- ============================================================================

-- Trigram search index support (optional: queries do not depend on it).
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_trgm unavailable (%); continuing without trigram indexes', SQLERRM;
END $$;

CREATE TABLE IF NOT EXISTS health_categories (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  slug          VARCHAR(140) NOT NULL UNIQUE,
  description   TEXT,
  body_system   VARCHAR(80),
  icon          VARCHAR(40),
  parent_id     INTEGER REFERENCES health_categories(id) ON DELETE SET NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Registry of external content providers and their licence terms.
-- Defaults are deliberately conservative: nothing is assumed reusable.
CREATE TABLE IF NOT EXISTS health_sources (
  id                       SERIAL PRIMARY KEY,
  name                     VARCHAR(160) NOT NULL UNIQUE,
  website_url              VARCHAR(500) NOT NULL,
  source_type              VARCHAR(40)  NOT NULL DEFAULT 'other'
                             CHECK (source_type IN ('government','international_body','public_health_agency','academic','publisher','other')),
  api_available            BOOLEAN NOT NULL DEFAULT FALSE,
  api_notes                TEXT,
  licence_name             VARCHAR(160),
  licence_url              VARCHAR(500),
  commercial_reuse         VARCHAR(20) NOT NULL DEFAULT 'unknown'
                             CHECK (commercial_reuse IN ('unknown','allowed','conditional','not_allowed')),
  reuse_permission_status  VARCHAR(30) NOT NULL DEFAULT 'needs_legal_review'
                             CHECK (reuse_permission_status IN ('needs_legal_review','approved','restricted','denied')),
  attribution_requirements TEXT,
  refresh_policy           TEXT,
  terms_url                VARCHAR(500),
  last_checked_at          TIMESTAMP,
  is_active                BOOLEAN NOT NULL DEFAULT TRUE,
  created_at               TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at               TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS health_conditions (
  id                 SERIAL PRIMARY KEY,
  name               VARCHAR(200) NOT NULL,
  slug               VARCHAR(220) NOT NULL UNIQUE,
  short_description  VARCHAR(500) NOT NULL,
  category_id        INTEGER NOT NULL REFERENCES health_categories(id) ON DELETE RESTRICT,
  status             VARCHAR(20) NOT NULL DEFAULT 'draft'
                       CHECK (status IN ('draft','pending_review','approved','published','needs_update','archived')),
  featured           BOOLEAN NOT NULL DEFAULT FALSE,
  content_origin     VARCHAR(30) NOT NULL DEFAULT 'original'
                       CHECK (content_origin IN ('original','licensed_adapted','external_link','permission_based')),
  legal_status       VARCHAR(20) NOT NULL DEFAULT 'not_required'
                       CHECK (legal_status IN ('not_required','pending','verified')),
  review_status      VARCHAR(30) NOT NULL DEFAULT 'unreviewed'
                       CHECK (review_status IN ('unreviewed','editorial_reviewed','medically_reviewed')),
  reviewed_by        VARCHAR(160),
  content_version    INTEGER NOT NULL DEFAULT 1,
  view_count         BIGINT  NOT NULL DEFAULT 0,
  published_at       TIMESTAMP,
  last_reviewed_at   TIMESTAMP,
  next_review_due_at TIMESTAMP,
  created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  initial            CHAR(1) GENERATED ALWAYS AS (UPPER(LEFT(name, 1))) STORED,
  search_vector      TSVECTOR GENERATED ALWAYS AS (
                       to_tsvector('english', COALESCE(name,'') || ' ' || COALESCE(short_description,''))
                     ) STORED
);

CREATE INDEX IF NOT EXISTS idx_health_conditions_category ON health_conditions(category_id);
CREATE INDEX IF NOT EXISTS idx_health_conditions_status   ON health_conditions(status);
CREATE INDEX IF NOT EXISTS idx_health_conditions_initial  ON health_conditions(initial);
CREATE INDEX IF NOT EXISTS idx_health_conditions_views    ON health_conditions(view_count DESC);
CREATE INDEX IF NOT EXISTS idx_health_conditions_fts      ON health_conditions USING GIN(search_vector);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    CREATE INDEX IF NOT EXISTS idx_health_conditions_name_trgm
      ON health_conditions USING GIN (name gin_trgm_ops);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS health_condition_sections (
  id            SERIAL PRIMARY KEY,
  condition_id  INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  section_type  VARCHAR(30) NOT NULL
                  CHECK (section_type IN ('overview','symptoms','causes','risk_factors','types',
                                          'diagnosis','treatment','complications','prevention','when_to_seek_care')),
  title         VARCHAR(160) NOT NULL,
  content       TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (condition_id, section_type)
);
CREATE INDEX IF NOT EXISTS idx_health_sections_condition ON health_condition_sections(condition_id, display_order);

-- Common names, medical synonyms and search keywords.
CREATE TABLE IF NOT EXISTS health_condition_aliases (
  id              SERIAL PRIMARY KEY,
  condition_id    INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  alias           VARCHAR(200) NOT NULL,
  normalized_alias VARCHAR(200) GENERATED ALWAYS AS (LOWER(alias)) STORED,
  UNIQUE (condition_id, normalized_alias)
);
CREATE INDEX IF NOT EXISTS idx_health_aliases_norm ON health_condition_aliases(normalized_alias);

CREATE TABLE IF NOT EXISTS health_condition_references (
  id               SERIAL PRIMARY KEY,
  condition_id     INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  source_id        INTEGER REFERENCES health_sources(id) ON DELETE SET NULL,
  reference_title  VARCHAR(300) NOT NULL,
  reference_url    VARCHAR(600) NOT NULL,
  publication_date DATE,
  access_date      DATE,
  attribution_text VARCHAR(500),
  licence_status   VARCHAR(30) NOT NULL DEFAULT 'unknown'
                     CHECK (licence_status IN ('unknown','link_only','licensed','permission_granted')),
  display_order    INTEGER NOT NULL DEFAULT 0,
  UNIQUE (condition_id, reference_url)
);
CREATE INDEX IF NOT EXISTS idx_health_refs_condition ON health_condition_references(condition_id);

-- Curated, reviewed relationships. "related" does NOT imply causation.
CREATE TABLE IF NOT EXISTS health_related_conditions (
  id                   SERIAL PRIMARY KEY,
  condition_id         INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  related_condition_id INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  relationship_type    VARCHAR(40) NOT NULL DEFAULT 'related'
                         CHECK (relationship_type IN ('related','same_body_system','shared_risk_factors','commonly_discussed_together')),
  review_status        VARCHAR(20) NOT NULL DEFAULT 'pending'
                         CHECK (review_status IN ('pending','approved','rejected')),
  CHECK (condition_id <> related_condition_id),
  UNIQUE (condition_id, related_condition_id)
);
CREATE INDEX IF NOT EXISTS idx_health_related_condition ON health_related_conditions(condition_id);

-- User-owned data. Cascade on user deletion (matches DELETE FROM "User").
CREATE TABLE IF NOT EXISTS health_bookmarks (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  condition_id INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, condition_id)
);
CREATE INDEX IF NOT EXISTS idx_health_bookmarks_user ON health_bookmarks(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS health_recently_viewed (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  condition_id INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  viewed_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, condition_id)
);
CREATE INDEX IF NOT EXISTS idx_health_recent_user ON health_recently_viewed(user_id, viewed_at DESC);

-- Audit trail of editorial changes (no personal health data).
CREATE TABLE IF NOT EXISTS health_content_audit_logs (
  id           SERIAL PRIMARY KEY,
  condition_id INTEGER REFERENCES health_conditions(id) ON DELETE SET NULL,
  actor_id     INTEGER,
  action       VARCHAR(60) NOT NULL,
  metadata     JSONB DEFAULT '{}',
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_health_audit_condition ON health_content_audit_logs(condition_id, created_at DESC);

-- Phase 2: immutable snapshots of every editorial change (article history).
CREATE TABLE IF NOT EXISTS health_content_versions (
  id              SERIAL PRIMARY KEY,
  condition_id    INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  version_number  INTEGER NOT NULL,
  status          VARCHAR(20) NOT NULL,
  content_snapshot JSONB NOT NULL,
  change_summary  VARCHAR(500),
  editor_id       INTEGER,
  reviewer_id     INTEGER,
  approval_status VARCHAR(30) NOT NULL DEFAULT 'draft',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  published_at    TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_health_versions_condition ON health_content_versions(condition_id, id DESC);
ALTER TABLE health_content_versions ALTER COLUMN approval_status TYPE VARCHAR(30);

-- Phase 2: edits to a live article are held here until approved and published,
-- so unapproved changes never overwrite what the public sees.
CREATE TABLE IF NOT EXISTS health_content_revisions (
  id             SERIAL PRIMARY KEY,
  condition_id   INTEGER NOT NULL UNIQUE REFERENCES health_conditions(id) ON DELETE CASCADE,
  payload        JSONB NOT NULL,
  change_summary VARCHAR(500),
  status         VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending_review','approved')),
  editor_id      INTEGER,
  reviewer_id    INTEGER,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Phase 3: source monitoring. One row per check of a cited source page. Only a
-- content fingerprint is kept (never the page text), so nothing is copied or reused.
CREATE TABLE IF NOT EXISTS health_source_update_checks (
  id            SERIAL PRIMARY KEY,
  source_id     INTEGER NOT NULL REFERENCES health_sources(id) ON DELETE CASCADE,
  url           VARCHAR(600) NOT NULL,
  status        VARCHAR(20) NOT NULL CHECK (status IN ('baseline','unchanged','changed','error')),
  http_status   INTEGER,
  content_hash  VARCHAR(64),
  etag          VARCHAR(300),
  last_modified VARCHAR(100),
  error         VARCHAR(500),
  checked_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_health_checks_url ON health_source_update_checks(url, id DESC);
CREATE INDEX IF NOT EXISTS idx_health_checks_source ON health_source_update_checks(source_id, id DESC);

-- Phase 3: work items for the editorial team. A detected change never edits or
-- unpublishes an article by itself; it asks a human to review it.
CREATE TABLE IF NOT EXISTS health_content_review_tasks (
  id              SERIAL PRIMARY KEY,
  condition_id    INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  source_id       INTEGER REFERENCES health_sources(id) ON DELETE SET NULL,
  task_type       VARCHAR(20) NOT NULL CHECK (task_type IN ('source_changed','review_due','manual')),
  status          VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','done','dismissed')),
  reason          VARCHAR(500) NOT NULL,
  details         JSONB DEFAULT '{}',
  created_by      INTEGER,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_by     INTEGER,
  resolved_at     TIMESTAMP,
  resolution_note VARCHAR(500)
);
CREATE INDEX IF NOT EXISTS idx_health_tasks_status ON health_content_review_tasks(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_tasks_condition ON health_content_review_tasks(condition_id, status);
-- At most one open task per article, type and source, so repeated runs never pile up duplicates.
CREATE UNIQUE INDEX IF NOT EXISTS uq_health_tasks_open
  ON health_content_review_tasks(condition_id, task_type, COALESCE(source_id, 0)) WHERE status = 'open';

-- Phase 4: multilingual-ready content. English stays in health_conditions; each other language is a
-- separate, reviewed translation tied to the English version it was made from. A translation is only
-- shown while it is published, has a named reviewer and still matches the current English version.
CREATE TABLE IF NOT EXISTS health_condition_translations (
  id                SERIAL PRIMARY KEY,
  condition_id      INTEGER NOT NULL REFERENCES health_conditions(id) ON DELETE CASCADE,
  language          VARCHAR(10) NOT NULL,
  name              VARCHAR(200) NOT NULL,
  short_description VARCHAR(500) NOT NULL,
  sections          JSONB NOT NULL DEFAULT '[]',
  source_version    INTEGER NOT NULL,
  status            VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  translated_by     VARCHAR(160),
  reviewed_by       VARCHAR(160),
  reviewed_at       TIMESTAMP,
  editor_id         INTEGER,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (condition_id, language)
);
CREATE INDEX IF NOT EXISTS idx_health_translations_lang ON health_condition_translations(language, status);

-- Phase 5: source catalog. A list of every condition topic the approved sources publish (NHS A-Z,
-- MedlinePlus health topics), kept up to date by the discovery job. Only titles, links and status are stored,
-- never page text. A topic is 'new' until it is linked to an article, drafted, or ignored by an editor.
CREATE TABLE IF NOT EXISTS health_source_catalog (
  id              SERIAL PRIMARY KEY,
  source_key      VARCHAR(20) NOT NULL,
  source_id       INTEGER REFERENCES health_sources(id) ON DELETE SET NULL,
  external_id     VARCHAR(200) NOT NULL,
  title           VARCHAR(300) NOT NULL,
  url             VARCHAR(600) NOT NULL,
  aliases         TEXT[] NOT NULL DEFAULT '{}',
  topic_groups    TEXT[] NOT NULL DEFAULT '{}',
  status          VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new','linked','drafted','ignored','removed')),
  condition_id    INTEGER REFERENCES health_conditions(id) ON DELETE SET NULL,
  skip_reason     VARCHAR(300),
  draft_attempts  INTEGER NOT NULL DEFAULT 0,
  draft_error     VARCHAR(300),
  first_seen_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_seen_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_drafted_at TIMESTAMP,
  UNIQUE (source_key, external_id)
);
CREATE INDEX IF NOT EXISTS idx_health_catalog_status ON health_source_catalog(status, source_key);
-- WHO fact sheets were added as a third source after the table first shipped.
ALTER TABLE health_source_catalog DROP CONSTRAINT IF EXISTS health_source_catalog_source_key_check;
ALTER TABLE health_source_catalog ADD CONSTRAINT health_source_catalog_source_key_check CHECK (source_key IN ('nhs','medlineplus','who'));

