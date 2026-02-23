
-- Remove the old check constraint and add a new one that includes 'small_order'
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_type_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_order_type_check 
  CHECK (order_type IN ('new_order', 'facades_order', 'veneer_order', 'reclamation', 'small_order'));
