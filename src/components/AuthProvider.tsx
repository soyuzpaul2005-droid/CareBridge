"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";

export type UserRole = "customer" | "admin";

interface AuthContextValue {
  role: UserRole;
  isAdmin: boolean;
  loading: boolean;
  modalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  loginAdmin: (username: string, password: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<UserRole>("customer");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    api
      .adminStatus()
      .then((res) => setRole(res.authenticated ? "admin" : "customer"))
      .catch(() => setRole("customer"))
      .finally(() => setLoading(false));
  }, []);

  const openModal = useCallback(() => setModalOpen(true), []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  const loginAdmin = useCallback(async (username: string, password: string) => {
    await api.adminLogin(username, password);
    setRole("admin");
    setModalOpen(false);
  }, []);

  const logoutAdmin = useCallback(async () => {
    await api.adminLogout();
    setRole("customer");
    setModalOpen(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      role,
      isAdmin: role === "admin",
      loading,
      modalOpen,
      openModal,
      closeModal,
      loginAdmin,
      logoutAdmin,
    }),
    [role, loading, modalOpen, openModal, closeModal, loginAdmin, logoutAdmin],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
