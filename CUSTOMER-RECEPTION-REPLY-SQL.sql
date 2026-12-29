-- Customer reply lookup: run this in Supabase SQL Editor.
-- Public users can only retrieve replies matching BOTH their exact name and phone.
-- The public website does not receive permission to read the customer_messages table.

CREATE OR REPLACE FUNCTION public.customer_check_replies(
  p_customer_name text,
  p_phone text
)
RETURNS TABLE (
  created_at timestamptz,
  admin_reply text,
  replied_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT cm.created_at, cm.admin_reply, cm.replied_at
  FROM public.customer_messages AS cm
  WHERE lower(trim(cm.customer_name)) = lower(trim(p_customer_name))
    AND regexp_replace(coalesce(cm.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
  ORDER BY cm.created_at DESC
  LIMIT 30;
$$;

REVOKE ALL ON FUNCTION public.customer_check_replies(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_check_replies(text, text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
