
-- Allow anonymous inserts on orders
CREATE POLICY "Anon can create orders"
ON public.orders FOR INSERT
WITH CHECK (true);

-- Allow anonymous selects on orders
CREATE POLICY "Anon can view all orders"
ON public.orders FOR SELECT
USING (true);

-- Allow anonymous inserts on order_files
CREATE POLICY "Anon can upload order files"
ON public.order_files FOR INSERT
WITH CHECK (true);

-- Allow anonymous selects on order_files
CREATE POLICY "Anon can view order files"
ON public.order_files FOR SELECT
USING (true);

-- Allow anonymous updates on orders (for kanban status changes)
CREATE POLICY "Anon can update orders"
ON public.orders FOR UPDATE
USING (true);
