import { useRouter } from "expo-router";
import { AuthScreen } from "@/components/auth-screen";
import { useAuthStore } from "@/store/authStore";
import { api } from "@/services/api";

export default function AuthPage() {
  const login = useAuthStore((s) => s.login);
  const router = useRouter();

  const handleLogin = async (email: string, password: string) => {
    const res = await api.post("/auth/login", { email, password });
    const { accessToken, refreshToken, user } = res.data;
    await login(user, accessToken, refreshToken);
    router.replace("/");
  };

  const handleRegister = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    zone?: string;
    role?: string;
    organizationId?: string;
    organizationName?: string;
  }) => {
    const res = await api.post("/auth/register", payload);
    const { accessToken, refreshToken, user } = res.data;
    await login(user, accessToken, refreshToken);
    router.replace("/");
  };

  return <AuthScreen onLogin={handleLogin} onRegister={handleRegister} />;
}
