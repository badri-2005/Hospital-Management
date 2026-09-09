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

    const role = user.app_metadata?.role;
    if (role !== "doctor") {
      return new Response(
        JSON.stringify({ error: "Doctor access only." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch doctor profile
    const { data: doctor, error: doctorError } = await supabase
      .from("doctors")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (doctorError || !doctor) {
      return new Response(
        JSON.stringify({ error: "Doctor profile not found." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const today = new Date().toISOString().split("T")[0];

    // Fetch appointments for this doctor's department OR directly assigned to this doctor
    const { data: deptAppointments } = await supabase
      .from("appointments")
      .select(`
        *,
        patients:patient_id (id, patient_code, full_name, email, mobile_number, gender, date_of_birth, blood_group, allergies, medical_conditions )
      `)
      .eq("department", doctor.department)
      .order("appointment_date", { ascending: false });

    const { data: doctorAppointments } = await supabase
      .from("appointments")
      .select(`
        *,
        patients:patient_id (id, patient_code, full_name, email, mobile_number, gender, date_of_birth, blood_group, allergies, medical_conditions )
      `)
      .eq("doctor_id", doctor.id)
      .order("appointment_date", { ascending: false });

    // Merge and dedupe by id
    const seenIds = new Set<string>();
    const appointments = [...(doctorAppointments || []), ...(deptAppointments || [])].filter((a: any) => {
      if (seenIds.has(a.id)) return false;
      seenIds.add(a.id);
      return true;
    });

    const todaysAppointments = (appointments || []).filter(
      (a: any) => a.appointment_date === today && a.status !== "cancelled"
    );
    const pendingAppointments = (appointments || []).filter(
      (a: any) => a.status === "pending"
    );
    const upcomingAppointments = (appointments || []).filter(
      (a: any) => a.appointment_date >= today && a.status === "confirmed"
    );

    // Fetch queue entries for this department (includes referred patients)
    const { data: queueEntries } = await supabase
      .from("queue_entries")
      .select(`
        *,
        patients:patient_id ( id, patient_code, full_name, gender, blood_group )
      `)
      .eq("department", doctor.department)
      .in("status", ["waiting", "in_consultation"])
      .order("position", { ascending: true });

    // Fetch prescriptions created by this doctor
    const { data: prescriptions } = await supabase
      .from("prescriptions")
      .select(`
        *,
        patients:patient_id ( id, patient_code, full_name )
      `)
      .eq("doctor_id", doctor.id)
      .order("prescribed_date", { ascending: false })
      .limit(20);

    // Stats
    const totalPatients = new Set((appointments || []).map((a: any) => a.patient_id)).size;
    const totalAppointments = (appointments || []).length;
    const totalPrescriptions = prescriptions ? prescriptions.length : 0;

    return new Response(
      JSON.stringify({
        doctor: {
          id: doctor.id,
          doctor_code: doctor.doctor_code,
          full_name: doctor.full_name,
          email: doctor.email,
          specialization: doctor.specialization,
          department: doctor.department,
          license_number: doctor.license_number,
          phone: doctor.phone,
          is_available: doctor.is_available,
        },
        stats: {
          totalPatients,
          totalAppointments,
          totalPrescriptions,
          todaysCount: todaysAppointments.length,
          pendingCount: pendingAppointments.length,
          upcomingCount: upcomingAppointments.length,
          queueCount: queueEntries ? queueEntries.length : 0,
        },
        todaysAppointments: todaysAppointments.slice(0, 10),
        pendingAppointments: pendingAppointments.slice(0, 10),
        upcomingAppointments: upcomingAppointments.slice(0, 10),
        queueEntries: queueEntries || [],
        recentPrescriptions: prescriptions || [],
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
