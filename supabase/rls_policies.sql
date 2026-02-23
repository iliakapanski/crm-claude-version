-- =====================================================================
-- RLS Policies для QazJihaz
-- Применять в Supabase Dashboard → SQL Editor
-- =====================================================================

-- Включаем RLS на всех таблицах
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_blanks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_price_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supply_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supply_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_inventory_checks ENABLE ROW LEVEL SECURITY;

-- ─── Вспомогательная функция: проверка роли ───────────────────────
CREATE OR REPLACE FUNCTION public.has_role(_role public.app_role, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- Короткие алиасы
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT public.has_role('admin', _user_id);
$$;

-- ─── ORDERS ──────────────────────────────────────────────────────────

-- Анонимные могут создавать заказы (без user_id)
CREATE POLICY "anon_insert_orders" ON public.orders
  FOR INSERT TO anon
  WITH CHECK (user_id IS NULL);

-- Авторизованные клиенты: CRUD на свои заказы
CREATE POLICY "client_select_own_orders" ON public.orders
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE POLICY "client_insert_orders" ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

-- Сотрудники: полный доступ
CREATE POLICY "staff_all_orders" ON public.orders
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- ─── ORDER FILES ─────────────────────────────────────────────────────

CREATE POLICY "anon_insert_order_files" ON public.order_files
  FOR INSERT TO anon
  WITH CHECK (true);

CREATE POLICY "client_select_own_files" ON public.order_files
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_files.order_id
      AND (orders.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

CREATE POLICY "client_insert_files" ON public.order_files
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_files.order_id
      AND (orders.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

CREATE POLICY "staff_all_order_files" ON public.order_files
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- ─── ORDER BLANKS ────────────────────────────────────────────────────

CREATE POLICY "staff_all_blanks" ON public.order_blanks
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- ─── ORDER COMMENTS ──────────────────────────────────────────────────

CREATE POLICY "staff_all_comments" ON public.order_comments
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- ─── PROFILES ────────────────────────────────────────────────────────

CREATE POLICY "user_own_profile" ON public.profiles
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "staff_read_profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

-- ─── SITE SETTINGS ──────────────────────────────────────────────────

CREATE POLICY "anyone_read_settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "admin_update_settings" ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ─── USER ROLES ──────────────────────────────────────────────────────

CREATE POLICY "user_own_roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "admin_all_roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ─── SUPPLIERS & PRICES ──────────────────────────────────────────────

CREATE POLICY "staff_all_suppliers" ON public.suppliers
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "staff_all_supplier_prices" ON public.supplier_prices
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "staff_all_supplier_files" ON public.supplier_price_files
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- ─── SUPPLY ──────────────────────────────────────────────────────────

CREATE POLICY "staff_all_supply_materials" ON public.supply_materials
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "staff_all_supply_deliveries" ON public.supply_deliveries
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- ─── WAREHOUSE ───────────────────────────────────────────────────────

CREATE POLICY "staff_all_warehouse_items" ON public.warehouse_items
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "staff_all_warehouse_movements" ON public.warehouse_movements
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "staff_all_inventory_checks" ON public.warehouse_inventory_checks
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- ─── STORAGE BUCKET ──────────────────────────────────────────────────

-- Выполнить через Dashboard → Storage → Policies:
-- Bucket: order-files
-- SELECT: authenticated (is_staff OR owner via orders.user_id)
-- INSERT: anon, authenticated
-- DELETE: staff only
