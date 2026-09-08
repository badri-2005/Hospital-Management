/*
# Queue position shift RPC

When a transferred patient is placed at position 1 with priority,
existing waiting entries in the same department need to shift down by 1.
This SECURITY DEFINER function handles that atomically.
*/

CREATE OR REPLACE FUNCTION shift_queue_positions(
  p_department text,
  p_min_position integer,
  p_increment integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE queue_entries
  SET position = position + p_increment,
      updated_at = now()
  WHERE department = p_department
    AND status IN ('waiting', 'in_consultation')
    AND position >= p_min_position
    AND is_transfer = false;
END;
$$;

REVOKE EXECUTE ON FUNCTION shift_queue_positions(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION shift_queue_positions(text, integer, integer) TO authenticated;
