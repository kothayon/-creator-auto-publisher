import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { DashboardSnapshot } from "./app-types";

export const dashboardQueryOptions = queryOptions({
  queryKey: ["dashboard"],
  queryFn: async (): Promise<DashboardSnapshot> => {
    const { data, error } = await supabase.functions.invoke("dashboard", { method: "GET" });
    if (error) throw new Error(error.message || "Dashboard request failed");
    if (!data || typeof data !== "object" || !("settings" in data)) {
      throw new Error("Dashboard returned an invalid response");
    }
    return data as DashboardSnapshot;
  },
  staleTime: 15_000,
});