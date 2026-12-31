import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { firebaseAuth } from "@/lib/firebase";

type AuthState = { user: User | null; loading: boolean; enabled: boolean };
const AuthContext = createContext<AuthState>({ user: null, loading: true, enabled: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!firebaseAuth) {
      setLoading(false);
      return;
    }
    return onAuthStateChanged(firebaseAuth, current => {
      setUser(current);
      setLoading(false);
    }, () => {
      setUser(null);
      setLoading(false);
    });
  }, []);
  return <AuthContext.Provider value={{ user, loading, enabled: Boolean(firebaseAuth) }}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }
