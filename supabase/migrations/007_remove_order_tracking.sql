-- =====================================================================
-- MIGRATION 007 - remove the customer "Track order" page's database function
-- Run ONCE after 006 (SQL Editor > New query > Run). Safe to run again.
-- Order date rules from 006 are NOT affected.
-- =====================================================================

drop function if exists public.order_status(bigint, text);
