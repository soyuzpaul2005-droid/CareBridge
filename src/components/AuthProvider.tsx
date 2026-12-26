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
import { api, type SignUpInput } from "@/lib/api";
import type { Account } from "@/lib/types";

export type UserRole = "customer" | "admin";

interface AuthContextValue {
  /** Who is signed in. Their records are private, and they never see the demo ones. */
  account: Account | null;
  signUp: (input: SignUpInput) => Promise<void>;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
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
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    void Promise.allSettled([
      api.adminStatus().then((res) => setRole(res.authenticated ? "admin" : "customer")),
      api.account().then((res) => setAccount(res.account)),
    ]).then(() => setLoading(false));
  }, []);

  const signUp = useCallback(async (input: SignUpInput) => setAccount((await api.signUp(input)).account), []);
  const signIn = useCallback(
    async (input: { email: string; password: string }) => setAccount((await api.signIn(input)).account),
    [],
  );
  const signOut = useCallback(async () => setAccount((await api.signOut()).account), []);
  const deleteAccount = useCallback(async (password: string) => setAccount((await api.deleteAccount(password)).account), []);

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
      account,
      signUp,
      signIn,
      signOut,
      deleteAccount,
      role,
      isAdmin: role === "admin",
      loading,
      modalOpen,
      openModal,
      closeModal,
      loginAdmin,
      logoutAdmin,
    }),
    [account, signUp, signIn, signOut, deleteAccount, role, loading, modalOpen, openModal, closeModal, loginAdmin, logoutAdmin],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
