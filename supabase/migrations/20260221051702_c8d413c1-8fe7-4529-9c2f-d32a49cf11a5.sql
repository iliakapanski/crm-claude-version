
-- Add new roles to the enum (must be committed separately before use)
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'constructor';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'supply';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'production';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'warehouse';
