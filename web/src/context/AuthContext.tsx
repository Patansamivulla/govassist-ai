import React, { createContext, useContext, useState } from "react";
import { govApi } from "../services/api";
import { SupportedLanguage, UserAccount } from "../types";

interface AuthCtx {
  user: UserAccount | null;
  login: (email: string, password: string) => Promise<UserAccount>;
  register: (fullName: string, email: string, password: string, lang: SupportedLanguage) => Promise<UserAccount>;
  logout: () => void;
}

const AuthContext = createContext<AuthCtx | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserAccount | null>(() => govApi.getStoredUser());

  const login = async (email: string, password: string) => {
    const acc = await govApi.login(email, password);
    setUser(acc);
    return acc;
  };

  const register = async (fullName: string, email: string, password: string, lang: SupportedLanguage) => {
    const acc = await govApi.register(fullName, email, password, lang);
    setUser(acc);
    return acc;
  };

  const logout = () => {
    govApi.clearSession();
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, register, logout }}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
