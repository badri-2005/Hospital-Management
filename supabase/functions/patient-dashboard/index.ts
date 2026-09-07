import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "You are not authorized to access this resource." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "You are not authorized to access this resource." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch patient record
    const { data: patient, error: patientError } = await supabase
      .from("patients")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (patientError || !patient) {
      return new Response(
        JSON.stringify({ error: "Patient record not found." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch upcoming appointment (nearest future or today's confirmed)
    const today = new Date().toISOString().split("T")[0];
    const { data: appointments } = await supabase
      .from("appointments")
      .select("*")
      .eq("patient_id", patient.id)
      .gte("appointment_date", today)
      .order("appointment_date", { ascending: true })
      .limit(1);

    const upcomingAppointment = appointments && appointments.length > 0 ? appointments[0] : null;

    // Fetch medical reports summary
    const { data: reports } = await supabase
      .from("medical_reports")
      .select("report_name, report_type, upload_date")
      .eq("patient_id", patient.id)
      .order("upload_date", { ascending: false })
      .limit(5);

    const totalReports = reports ? reports.length : 0;
    const latestReport = reports && reports.length > 0 ? reports[0] : null;

    // Fetch medical history
    const { data: history } = await supabase
      .from("medical_history")
      .select("*")
      .eq("patient_id", patient.id)
      .order("last_visit", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Fetch recent activities
    const { data: activities } = await supabase
      .from("activity_logs")
      .select("*")
      .eq("patient_id", patient.id)
      .order("created_at", { ascending: false })
      .limit(10);

    // Fetch notifications
    const { data: notifications } = await supabase
      .from("notifications")
      .select("*")
      .eq("patient_id", patient.id)
      .order("created_at", { ascending: false })
      .limit(10);

    // Fetch active queue entry
    const { data: queueEntry } = await supabase
      .from("queue_entries")
      .select("*")
      .eq("patient_id", patient.id)
      .in("status", ["waiting", "in_consultation"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const queueSummary = queueEntry
      ? {
          doctor: queueEntry.doctor_name,
          token_number: queueEntry.token_number,
          position: queueEntry.position,
          estimated_wait_minutes: queueEntry.estimated_wait_minutes,
          available: queueEntry.status === "in_consultation",
        }
      : {
          doctor: "Not in queue",
          token_number: "—",
          position: 0,
          estimated_wait_minutes: 0,
          available: false,
        };

    return new Response(
      JSON.stringify({
        patient: {
          id: patient.id,
          patient_code: patient.patient_code,
          full_name: patient.full_name,
          date_of_birth: patient.date_of_birth,
          gender: patient.gender,
          mobile_number: patient.mobile_number,
          email: patient.email,
          address: patient.address,
          emergency_contact_name: patient.emergency_contact_name,
          emergency_contact_number: patient.emergency_contact_number,
          blood_group: patient.blood_group,
          allergies: patient.allergies,
          medical_conditions: patient.medical_conditions,
          created_at: patient.created_at,
          updated_at: patient.updated_at,
        },
        upcoming_appointment: upcomingAppointment,
        queue_summary: queueSummary,
        medical_reports: {
          total: totalReports,
          latest: latestReport,
        },
        medical_history: history,
        recent_activities: activities || [],
        notifications: notifications || [],
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(
      JSON.stringify({ error: "Something went wrong. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
