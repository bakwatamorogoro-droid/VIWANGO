import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle, AlertTriangle, Home, Clock } from "lucide-react";

interface Result {
  score: number; total: number; status: string; reason?: string;
  needsGrading?: boolean; attemptId?: string;
}

const ExamResult = () => {
  const navigate = useNavigate();
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    // Try sessionStorage first (normal flow)
    let raw = sessionStorage.getItem("isStudyMum_result");
    // Fallback to localStorage (after refresh)
    if (!raw) raw = localStorage.getItem("isStudyMum_last_result");

    if (!raw) { navigate("/", { replace: true }); return; }

    const parsed: Result = JSON.parse(raw);
    setResult(parsed);

    // Save to localStorage as backup so refresh doesn't lose the result
    localStorage.setItem("isStudyMum_last_result", raw);

    // Clean up session — student is done
    sessionStorage.removeItem("isStudyMum_student");
    sessionStorage.removeItem("isStudyMum_result");
  }, [navigate]);

  if (!result) return null;

  const pct = result.total > 0 ? Math.round((result.score / result.total) * 100) : 0;
  const passed = pct >= 50;
  const auto = result.status === "auto_submitted" || result.status === "terminated";

  const Icon = auto ? AlertTriangle : passed ? CheckCircle2 : XCircle;
  const colorClass = auto ? "text-warning" : passed ? "text-accent" : "text-destructive";

  const statusLabel = result.status === "terminated"
    ? "Mtihani Uliokoma (Ukiukaji)"
    : result.status === "auto_submitted"
      ? "Uliwasilishwa Otomatiki"
      : "Umewasilishwa";

  return (
    <div className="min-h-screen bg-gradient-exam text-foreground grid place-items-center p-6 scene-3d">
      <Card className="max-w-md w-full p-8 text-center shadow-elegant card-3d float-3d bg-card">
        <div className={`inline-flex h-20 w-20 rounded-full bg-current/10 items-center justify-center mb-4 ${colorClass}`}>
          <Icon className="h-10 w-10" />
        </div>
        <h1 className="text-2xl font-extrabold mb-1">Mtihani {statusLabel}</h1>
        {result.reason && (
          <p className="text-sm text-warning mb-2 flex items-center justify-center gap-1">
            <AlertTriangle className="h-4 w-4" /> {result.reason}
          </p>
        )}

        <div className="my-6 py-6 border-y border-border">
          {result.needsGrading ? (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2 text-xs uppercase text-warning tracking-widest mb-1">
                <Clock className="h-4 w-4" /> Inasubiri Kupimwa
              </div>
              {/* Show auto-graded portion if any */}
              {result.total > 0 && (
                <p className="text-sm text-muted-foreground">
                  Sehemu iliyopimwa otomatiki: <span className="font-bold text-foreground">{result.score}/{result.total}</span>
                </p>
              )}
              <p className="text-sm text-muted-foreground mt-2">
                Mtihani wako una maswali ya insha. Admin atayapima na kuchapisha matokeo rasmi.
                Angalia matokeo baadaye kwa namba yako ya usajili.
              </p>
            </div>
          ) : (
            <>
              <div className="text-xs uppercase text-muted-foreground tracking-widest mb-1">Matokeo ya Mtihani</div>
              <div className="font-mono-num text-5xl font-extrabold">
                {result.score}<span className="text-2xl text-muted-foreground">/{result.total}</span>
              </div>
              <div className={`text-lg font-bold mt-2 ${colorClass}`}>{pct}%</div>
              <div className={`text-sm font-semibold mt-1 ${colorClass}`}>
                {passed ? "✅ UMEFAULU" : "❌ HUKUFAULU"}
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Matokeo rasmi yatachapishwa na admin.
              </p>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button asChild variant="outline"><Link to="/results">Angalia Matokeo</Link></Button>
          <Button asChild><Link to="/"><Home className="h-4 w-4 mr-2" /> Nyumbani</Link></Button>
        </div>
      </Card>
    </div>
  );
};

export default ExamResult;
