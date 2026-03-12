import { useAuth } from "@/components/auth/auth-provider";

/**
 * Returns a formatting function that converts UTC dates to the authenticated
 * user's stored timezone using Intl.DateTimeFormat.
 *
 * Usage:
 *   const formatDate = useFormatDate();
 *   formatDate(someDate)           // "12/03/2026"
 *   formatDate(someDate, true)     // "12/03/2026 14:30"
 */
export function useFormatDate() {
  const { user } = useAuth();
  const timezone = (user as any)?.timezone || "Africa/Casablanca";

  const formatDate = (
    value: string | Date | null | undefined,
    includeTime = false
  ): string => {
    if (!value) return "-";

    const date = typeof value === "string" ? new Date(value) : value;
    if (isNaN(date.getTime())) return "-";

    const options: Intl.DateTimeFormatOptions = {
      timeZone: timezone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    };

    if (includeTime) {
      options.hour = "2-digit";
      options.minute = "2-digit";
    }

    try {
      return new Intl.DateTimeFormat("fr-FR", options).format(date);
    } catch {
      // Fallback if timezone string is invalid
      return new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "Africa/Casablanca" }).format(date);
    }
  };

  return formatDate;
}
