import {
  createContext,
  FC,
  ReactNode,
  useContext,
  useEffect,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { me } from "@/api/auth";
import { User } from "@shared/schema";

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  permissions: string[];
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const token = localStorage.getItem("token");
  const {
    data: user,
    isLoading: isQueryLoading,
    isError,
    isSuccess,
  } = useQuery<User>({
    queryKey: ["me"],
    queryFn: me,
    enabled: !!token,
    retry: 1,
  });

  useEffect(() => {
    if (isError) {
      localStorage.removeItem("token");
    }
  }, [isError]);

  const isAuthenticated = isSuccess && !!user;
  const isLoading = isQueryLoading && !!token;

  const authContextValue: AuthContextType = {
    isAuthenticated,
    isLoading,
    user: user || null,
    permissions: user ? user.permissions.map(p => p.name) : [],
  };

  return (
    <AuthContext.Provider value={authContextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}; 