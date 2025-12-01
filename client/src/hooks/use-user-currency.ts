import { useQuery } from "@tanstack/react-query";

interface UserCurrencyResponse {
  currency: string;
}

export function useUserCurrency() {
  const { data, isLoading, error, refetch } = useQuery<UserCurrencyResponse>({
    queryKey: ["/api/user/currency"],
    staleTime: 0,
  });

  return {
    currency: data?.currency ?? "EUR",
    isLoading,
    error,
    refetch,
  };
}
