"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createAppKit } from "@reown/appkit/react";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { base, polygon } from "@reown/appkit/networks";
import { useState, type ReactNode } from "react";
import { WagmiProvider } from "wagmi";

const projectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID;
const networks = [base, polygon] as const;
const wagmiAdapter = projectId
  ? new WagmiAdapter({ networks: [...networks], projectId, ssr: true })
  : null;

if (projectId && wagmiAdapter) {
  createAppKit({
    adapters: [wagmiAdapter],
    networks: [...networks],
    defaultNetwork: base,
    projectId,
    metadata: {
      name: "Playline",
      description: "Playline crypto wallet connection",
      url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      icons: [],
    },
    features: { analytics: false },
  });
}

export function ReownProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  if (!wagmiAdapter) return children;

  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}