import { useQuery } from "@tanstack/react-query";

interface DomainConfig {
  isPublicDomain: boolean;
  publicFormDomain: string;
  adminDomain: string;
}

export function useDomain() {
  const { data, isLoading } = useQuery<DomainConfig>({
    queryKey: ["domainConfig"],
    queryFn: async () => {
      const response = await fetch("/api/config/domain");
      if (!response.ok) {
        return { isPublicDomain: false, publicFormDomain: "localhomepros-contactus.com", adminDomain: "ghostleads.app" };
      }
      return response.json();
    },
    staleTime: Infinity,
  });

  return {
    isPublicDomain: data?.isPublicDomain ?? false,
    publicFormDomain: data?.publicFormDomain ?? "localhomepros-contactus.com",
    adminDomain: data?.adminDomain ?? "ghostleads.app",
    isLoading,
    getPublicFormUrl: (slug: string) => `https://${data?.publicFormDomain || "localhomepros-contactus.com"}/f/${slug}`,
  };
}
