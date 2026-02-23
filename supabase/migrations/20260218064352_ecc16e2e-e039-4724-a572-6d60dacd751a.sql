
-- Remove the restrictive check constraint on status column
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
