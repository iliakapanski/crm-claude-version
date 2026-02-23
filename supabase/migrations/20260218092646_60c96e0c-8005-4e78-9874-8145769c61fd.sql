
-- 1. Remove the overly permissive "Anon can view all orders" policy
--    (anonymous users should NOT be able to read all orders with customer data)
DROP POLICY IF EXISTS "Anon can view all orders" ON public.orders;

-- 2. Remove "Anon can view order files" — file paths should not be public
DROP POLICY IF EXISTS "Anon can view order files" ON public.order_files;

-- 3. Remove "Anon can update orders" — anonymous users should NOT modify orders
--    (they can only CREATE via the public form)
DROP POLICY IF EXISTS "Anon can update orders" ON public.orders;

-- NOTE: "Anon can create orders" and "Anon can upload order files" are kept
-- because the form is intentionally public (clients submit without registration)
