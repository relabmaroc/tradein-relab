import { useQuery } from "@tanstack/react-query";

interface UserCurrencyResponse {
  currency: string;
}

export function useUserCurrency() {
  const { data, isLoading, error } = useQuery<UserCurrencyResponse>({
    queryKey: ["/api/user/currency"],
    staleTime: Infinity,
  });

  return {
    currency: data?.currency ?? "EUR",
    isLoading,
    error,
  };
}
