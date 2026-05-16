import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Home } from "lucide-react";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    console.warn("404: route not found:", location.pathname);
    // If this looks like an exam route that a student refreshed on, redirect gently
    const examRoutes = ["/exam/take", "/exam/instructions", "/exam/result", "/exam/revision"];
    if (examRoutes.some((r) => location.pathname.startsWith(r))) {
      navigate("/exam/register", { replace: true });
      return;
    }
    if (location.pathname.startsWith("/admin")) {
      navigate("/admin/login", { replace: true });
      return;
    }
    // Count down and go home
    const t = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) { clearInterval(t); navigate("/", { replace: true }); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [location.pathname, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <div className="text-center max-w-sm px-6">
        <div className="text-7xl font-bold text-muted-foreground mb-4">404</div>
        <h1 className="text-xl font-semibold mb-2">Ukurasa haukupatikana</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Ukurasa huu haupo. Utarediwa nyumbani kwa sekunde {countdown}...
        </p>
        <Button onClick={() => navigate("/", { replace: true })}>
          <Home className="h-4 w-4 mr-2" /> Rudi Nyumbani
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
