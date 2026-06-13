"use client";

import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { Button } from "@/components/ui/Button";
import { Wallet } from "@/components/Icons";
import { shortAddr } from "@/lib/format";

export function ConnectButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, status } = useConnect();
  const { disconnect } = useDisconnect();
  // Avoid SSR/client hydration mismatch: wallet state only exists client-side.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (mounted && isConnected && address) {
    return (
      <Button variant="outline" size="sm" onClick={() => disconnect()}>
        <Wallet className="h-4 w-4" />
        <span className="font-mono">{shortAddr(address)}</span>
      </Button>
    );
  }

  const connector = connectors[0];
  return (
    <Button
      size="sm"
      loading={status === "pending"}
      onClick={() => connector && connect({ connector })}
      disabled={!connector}
    >
      <Wallet className="h-4 w-4" />
      Connect
    </Button>
  );
}
