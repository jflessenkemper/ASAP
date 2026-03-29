-- Migration to add columns for tracking privacy policy consent, specifically for APP 5 (location data).
-- This is a legal requirement to maintain an audit trail of user consent.

ALTER TABLE "clients"
ADD COLUMN IF NOT EXISTS location_consent_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS privacy_policy_version TEXT;

ALTER TABLE "employees"
ADD COLUMN IF NOT EXISTS location_consent_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS privacy_policy_version TEXT;
