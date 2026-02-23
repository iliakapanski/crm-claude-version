
-- Table for comments/notes at each stage of the pipeline
CREATE TABLE public.order_comments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  stage TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.order_comments ENABLE ROW LEVEL SECURITY;

-- Managers/admins can do everything
CREATE POLICY "Managers can view order comments"
  ON public.order_comments FOR SELECT
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can create order comments"
  ON public.order_comments FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can delete order comments"
  ON public.order_comments FOR DELETE
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Add specifications JSONB field to orders (materials, sizes, components)
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '[]'::jsonb;

-- Index for faster comment lookups
CREATE INDEX idx_order_comments_order_id ON public.order_comments(order_id);
