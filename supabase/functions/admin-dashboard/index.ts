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
    if (role !== "admin") {
      return new Response(
        JSON.stringify({ error: "Admin access only." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminSupabase = createClient(supabaseUrl, serviceRoleKey);

    // Fetch all doctors
    const { data: doctors, error: doctorsError } = await adminSupabase
      .from("doctors")
      .select("*")
      .order("created_at", { ascending: false });

    if (doctorsError) {
      return new Response(
        JSON.stringify({ error: "Something went wrong. Please try again." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch all patients count
    const { count: totalPatients } = await adminSupabase
      .from("patients")
      .select("id", { count: "exact", head: true });

    // Fetch all appointments count
    const { count: totalAppointments } = await adminSupabase
      .from("appointments")
      .select("id", { count: "exact", head: true });

    // Fetch today's appointments count
    const today = new Date().toISOString().split("T")[0];
    const { count: todaysAppointments } = await adminSupabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("appointment_date", today);

    // Department distribution
    const { data: deptData } = await adminSupabase
      .from("doctors")
      .select("department");
    const deptCounts: Record<string, number> = {};
    (deptData || []).forEach((d: any) => {
      deptCounts[d.department] = (deptCounts[d.department] || 0) + 1;
    });

    return new Response(
      JSON.stringify({
        stats: {
          totalDoctors: doctors ? doctors.length : 0,
          totalPatients: totalPatients || 0,
          totalAppointments: totalAppointments || 0,
          todaysAppointments: todaysAppointments || 0,
        },
        doctors: doctors || [],
        departmentDistribution: deptCounts,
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
