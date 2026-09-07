/*
# Revoke PUBLIC execute on generate_patient_id

The function is only called internally by the set_patient_code trigger.
Revoke EXECUTE from PUBLIC to prevent any role from calling it via the REST API.
*/

REVOKE EXECUTE ON FUNCTION generate_patient_id() FROM PUBLIC;
