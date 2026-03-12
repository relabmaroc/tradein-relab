import { useQuery } from "@tanstack/react-query";

interface WorkingHoursStatus {
  allowed: boolean;
  workingHoursStart: string;
  workingHoursEnd: string;
  timezone: string;
  currentTime?: string;
}

/**
 * Checks whether the authenticated user is currently within their
 * configured working hours. Polls every 60 seconds.
 */
export function useWorkingHours() {
  const { data, isLoading } = useQuery<WorkingHoursStatus>({
    queryKey: ["/api/check-working-hours"],
    refetchInterval: 60 * 1000,
    staleTime: 30 * 1000,
  });

  const allowed = isLoading ? true : (data?.allowed ?? true);
  const start = data?.workingHoursStart ?? "00:00";
  const end = data?.workingHoursEnd ?? "23:59";
  const unrestricted = start === "00:00" && end === "23:59";

  return {
    allowed,
    isLoading,
    workingHoursStart: start,
    workingHoursEnd: end,
    unrestricted,
    timezone: data?.timezone ?? "",
  };
}
