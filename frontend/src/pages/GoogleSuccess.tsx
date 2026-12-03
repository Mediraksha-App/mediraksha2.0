import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { toast } from "react-hot-toast";

// Landing page after backend Google OAuth: reads #token=...&role=... from the URL fragment.
const GoogleSuccess = () => {
  const navigate = useNavigate();
  const handled = useRef(false);

  useEffect(() => {
    // StrictMode runs effects twice in dev; the URL token is consumed on the first run.
    if (handled.current) return;
    handled.current = true;

    const params = new URLSearchParams(window.location.hash.slice(1));
    const token = params.get("token");
    const role = params.get("role");
    window.history.replaceState(null, "", window.location.pathname);

    if (!token) {
      toast.error("Google sign-in failed. Please try again.");
      navigate("/auth", { replace: true });
      return;
    }
    localStorage.setItem("token", token);
    toast.success("Signed in with Google!");
    navigate(role === "doctor" ? "/doctor" : "/", { replace: true });
  }, [navigate]);

  return <div className="min-h-screen flex items-center justify-center text-slate-500">Signing you in…</div>;
};

export default GoogleSuccess;
