
CREATE TABLE public.order_blanks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  blank_number INTEGER NOT NULL,
  manager TEXT,
  planned_date TEXT,
  order_title TEXT,
  has_basis_model TEXT DEFAULT 'Нет',
  client_material TEXT DEFAULT 'Нет',
  notes TEXT,
  lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  total NUMERIC NOT NULL DEFAULT 0,
  nds NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.order_blanks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers can view order blanks"
ON public.order_blanks FOR SELECT
USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can create order blanks"
ON public.order_blanks FOR INSERT
WITH CHECK (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can update order blanks"
ON public.order_blanks FOR UPDATE
USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can delete order blanks"
ON public.order_blanks FOR DELETE
USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));
