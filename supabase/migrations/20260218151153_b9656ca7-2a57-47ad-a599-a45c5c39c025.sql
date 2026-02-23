
-- Function to link anonymous orders to a user account by email
CREATE OR REPLACE FUNCTION public.link_orders_by_email(_user_id uuid, _email text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count integer;
BEGIN
  UPDATE public.orders
  SET user_id = _user_id
  WHERE user_id IS NULL
    AND lower(client_email) = lower(_email);
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;
