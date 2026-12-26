"use client";

import { createContext, useContext, type ReactNode } from "react";
import { accountCapabilities, type AccountCapabilities } from "../lib/capabilities";

const Access = createContext<AccountCapabilities>(accountCapabilities(null));

/** Só esconde o que não faz sentido mostrar; quem decide de verdade é o servidor. */
export function AccountAccessProvider({ value, children }: { value: AccountCapabilities; children: ReactNode }) {
  return <Access.Provider value={value}>{children}</Access.Provider>;
}
export const useAccountCapabilities = () => useContext(Access);
