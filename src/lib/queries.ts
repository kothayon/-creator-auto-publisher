import { queryOptions } from "@tanstack/react-query";
import { getDashboardSnapshot } from "./dashboard.functions";

export const dashboardQueryOptions = queryOptions({
  queryKey: ["dashboard"],
  queryFn: () => getDashboardSnapshot(),
  staleTime: 15_000,
});