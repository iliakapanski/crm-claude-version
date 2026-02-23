
-- Add DELETE policies for managers and admins on orders
CREATE POLICY "Managers can delete orders"
  ON public.orders FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'manager'::app_role) OR 
    public.has_role(auth.uid(), 'admin'::app_role)
  );

-- Add DELETE policies for managers and admins on order_files
CREATE POLICY "Managers can delete order files"
  ON public.order_files FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'manager'::app_role) OR 
    public.has_role(auth.uid(), 'admin'::app_role)
  );
