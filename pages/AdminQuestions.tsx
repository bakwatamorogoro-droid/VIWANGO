// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, Plus, Trash2, Edit, ListChecks, FileUp, FileText, X, Loader2 } from "lucide-react";
import { verifyAdmin } from "@/lib/adminAuth";

type QType = "mcq" | "true_false" | "short_answer" | "long_answer" | "matching";

interface Question {
  id: string; question_text: string; question_type: QType;
  options: any; correct_answer: string; marks: number; position: number;
  attachment_url?: string | null;
}

const TYPE_LABELS: Record<QType, string> = {
  mcq: "MCQ",
  true_false: "Kweli/Sio Kweli",
  short_answer: "Jibu Fupi",
  long_answer: "Jibu Refu (Insha)",
  matching: "Linganisha (Matching)",
};

const AdminQuestions = () => {
  const { examId } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState<any>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);

  const [type, setType] = useState<QType>("mcq");
  const [text, setText] = useState("");
  const [options, setOptions] = useState<string[]>(["", "", "", ""]);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [shortCorrect, setShortCorrect] = useState("");
  const [marks, setMarks] = useState(1);
  const [pairs, setPairs] = useState<{ left: string; right: string }[]>([
    { left: "", right: "" }, { left: "", right: "" }, { left: "", right: "" },
  ]);

  // PDF / attachment
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachFile, setAttachFile] = useState<File | null>(null);
  const [attachPreviewUrl, setAttachPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    verifyAdmin().then((a) => {
      if (!a) { navigate("/admin/login"); return; }
      load();
    });
  }, [examId]);

  const load = async () => {
    const { data: ex } = await supabase.from("exams").select("*").eq("id", examId).single();
    setExam(ex);
    const { data: qs } = await supabase.from("questions").select("*").eq("exam_id", examId).order("position");
    setQuestions((qs as any) || []);
  };

  const resetForm = () => {
    setAttachFile(null); setAttachPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const openCreate = () => {
    setEditing(null);
    setType("mcq"); setText(""); setOptions(["", "", "", ""]);
    setCorrectIdx(0); setShortCorrect(""); setMarks(1);
    setPairs([{ left: "", right: "" }, { left: "", right: "" }, { left: "", right: "" }]);
    resetForm();
    setShowForm(true);
  };

  const openEdit = (q: Question) => {
    setEditing(q);
    setType(q.question_type); setText(q.question_text); setMarks(q.marks);
    setAttachFile(null);
    setAttachPreviewUrl(q.attachment_url || null);
    if (fileInputRef.current) fileInputRef.current.value = "";

    if (q.question_type === "mcq" && Array.isArray(q.options)) {
      setOptions([...q.options, "", "", "", ""].slice(0, Math.max(4, q.options.length)));
      setCorrectIdx(Math.max(0, q.options.indexOf(q.correct_answer)));
    } else if (q.question_type === "true_false") {
      setShortCorrect(q.correct_answer === "True" ? "true" : "false");
    } else if (q.question_type === "matching") {
      try {
        const map = JSON.parse(q.correct_answer || "{}");
        const lefts: string[] = (q.options && (q.options as any).left) || Object.keys(map);
        const ps = lefts.map((l) => ({ left: l, right: String(map[l] ?? "") }));
        setPairs(ps.length ? ps : [{ left: "", right: "" }]);
      } catch { setPairs([{ left: "", right: "" }]); }
    } else {
      setShortCorrect(q.correct_answer);
    }
    setShowForm(true);
  };

  const uploadAttachment = async (file: File): Promise<string> => {
    const ext = file.name.split(".").pop() || "bin";
    const path = `${examId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("question-attachments")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (error) throw error;
    const { data: pub } = supabase.storage.from("question-attachments").getPublicUrl(path);
    return pub.publicUrl;
  };

  const removeAttachment = async () => {
    setAttachFile(null);
    setAttachPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (editing) {
      await supabase.from("questions").update({ attachment_url: null }).eq("id", editing.id);
      setEditing({ ...editing, attachment_url: null });
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    let payload: any = {
      exam_id: examId, question_text: text, question_type: type, marks,
      position: editing?.position ?? questions.length,
    };

    setUploading(true);
    try {
      if (attachFile) {
        const url = await uploadAttachment(attachFile);
        payload.attachment_url = url;
      } else if (attachPreviewUrl === null && editing?.attachment_url) {
        payload.attachment_url = null;
      }
    } catch (err: any) {
      toast.error("Imeshindikana kupakia faili: " + (err.message || "Jaribu tena."));
      setUploading(false);
      return;
    }
    setUploading(false);

    if (type === "mcq") {
      const cleaned = options.map((o) => o.trim()).filter(Boolean);
      if (cleaned.length < 2) return toast.error("Weka angalau chaguo 2.");
      const correct = options[correctIdx]?.trim();
      if (!correct) return toast.error("Chagua jibu sahihi.");
      payload.options = cleaned;
      payload.correct_answer = correct;
    } else if (type === "true_false") {
      const v = (shortCorrect || "").trim().toLowerCase();
      if (v !== "true" && v !== "false") return toast.error("Chagua True au False.");
      payload.options = ["True", "False"];
      payload.correct_answer = v === "true" ? "True" : "False";
    } else if (type === "short_answer") {
      if (!shortCorrect.trim()) return toast.error("Weka jibu sahihi.");
      payload.options = null;
      payload.correct_answer = shortCorrect.trim();
    } else if (type === "long_answer") {
      payload.options = null;
      payload.correct_answer = shortCorrect.trim() || "[Manual grading]";
    } else {
      const cleaned = pairs
        .map((p) => ({ left: p.left.trim(), right: p.right.trim() }))
        .filter((p) => p.left && p.right);
      if (cleaned.length < 2) return toast.error("Weka angalau jozi 2 za kulinganisha.");
      const lefts = cleaned.map((p) => p.left);
      const rights = cleaned.map((p) => p.right);
      const map: Record<string, string> = {};
      cleaned.forEach((p) => { map[p.left] = p.right; });
      payload.options = { left: lefts, right: rights };
      payload.correct_answer = JSON.stringify(map);
    }

    if (editing) {
      const { error } = await supabase.from("questions").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Swali limesasishwa");
    } else {
      const { error } = await supabase.from("questions").insert(payload);
      if (error) return toast.error(error.message);
      toast.success("Swali limeongezwa");
    }
    setShowForm(false);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Futa swali hili?")) return;
    await supabase.from("questions").delete().eq("id", id);
    load();
  };

  if (!exam) return null;

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8">
        <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" /> Mitihani
        </Link>
        <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-extrabold">{exam.title}</h1>
            <p className="text-sm text-muted-foreground">{questions.length} maswali</p>
          </div>
          <Button onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Swali Jipya</Button>
        </div>

        {showForm && (
          <Card className="p-6 mb-6 shadow-card">
            <h2 className="font-bold mb-4">{editing ? "Hariri Swali" : "Swali Jipya"}</h2>
            <form onSubmit={save} className="space-y-4">
              <div>
                <Label>Aina ya Swali</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {(["mcq","true_false","short_answer","long_answer","matching"] as QType[]).map((t) => (
                    <Button key={t} type="button" size="sm" variant={type === t ? "default" : "outline"} onClick={() => setType(t)}>
                      {TYPE_LABELS[t]}
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <Label>Swali</Label>
                <Textarea value={text} onChange={(e) => setText(e.target.value)} required rows={2} />
              </div>

              {/* ─── PDF / IMAGE ATTACHMENT ─── */}
              <div>
                <Label>Kiambatisho cha PDF au Picha <span className="text-muted-foreground font-normal">(si lazima)</span></Label>
                {(attachPreviewUrl || attachFile) ? (
                  <div className="mt-2 flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/30">
                    <FileText className="h-8 w-8 text-primary shrink-0" />
                    <div className="min-w-0 flex-1">
                      {attachFile ? (
                        <p className="text-sm font-medium truncate">{attachFile.name}</p>
                      ) : (
                        <a href={attachPreviewUrl!} target="_blank" rel="noopener noreferrer"
                          className="text-sm font-medium text-accent hover:underline truncate block">
                          Angalia faili lililopo ↗
                        </a>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {attachFile ? `${(attachFile.size / 1024).toFixed(1)} KB` : "Faili lililohifadhiwa"}
                      </p>
                    </div>
                    <Button type="button" size="sm" variant="ghost" onClick={removeAttachment} className="text-destructive hover:text-destructive shrink-0">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div
                    className="mt-2 border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FileUp className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Bonyeza hapa kupakia PDF au picha</p>
                    <p className="text-xs text-muted-foreground mt-1">PDF, PNG, JPG · max 10MB</p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.gif,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.size > 10 * 1024 * 1024) { toast.error("Faili ni kubwa sana. Kikomo ni 10MB."); return; }
                    setAttachFile(f); setAttachPreviewUrl(null);
                  }}
                />
              </div>

              {type === "mcq" && (
                <div>
                  <Label>Chaguo (chagua jibu sahihi)</Label>
                  <div className="space-y-2 mt-1">
                    {options.map((opt, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input type="radio" name="correct" checked={correctIdx === i} onChange={() => setCorrectIdx(i)} className="h-4 w-4" />
                        <span className="font-bold w-5 text-sm">{String.fromCharCode(65 + i)}.</span>
                        <Input value={opt} onChange={(e) => { const a = [...options]; a[i] = e.target.value; setOptions(a); }} placeholder={`Chaguo ${i + 1}`} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {type === "true_false" && (
                <div>
                  <Label>Jibu Sahihi</Label>
                  <div className="flex gap-2 mt-1">
                    <Button type="button" size="sm" variant={shortCorrect === "true" ? "default" : "outline"} onClick={() => setShortCorrect("true")}>True (Kweli)</Button>
                    <Button type="button" size="sm" variant={shortCorrect === "false" ? "default" : "outline"} onClick={() => setShortCorrect("false")}>False (Sio Kweli)</Button>
                  </div>
                </div>
              )}

              {type === "short_answer" && (
                <div>
                  <Label>Jibu Sahihi</Label>
                  <Input value={shortCorrect} onChange={(e) => setShortCorrect(e.target.value)} placeholder="Jibu kamili" />
                  <p className="text-xs text-muted-foreground mt-1">Linganishwa kwa case-insensitive.</p>
                </div>
              )}

              {type === "long_answer" && (
                <div>
                  <Label>Mwongozo wa Jibu (kwa admin pekee)</Label>
                  <Textarea value={shortCorrect} onChange={(e) => setShortCorrect(e.target.value)} rows={3} placeholder="Andika mfano wa jibu sahihi..." />
                  <p className="text-xs text-warning mt-1">⚠ Maswali ya insha hupimwa <strong>kwa mkono</strong> na admin.</p>
                </div>
              )}

              {type === "matching" && (
                <div>
                  <Label>Jozi za Kulinganisha (Kushoto ↔ Kulia)</Label>
                  <div className="space-y-2 mt-2">
                    {pairs.map((p, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="font-bold w-6 text-sm text-muted-foreground">{i + 1}.</span>
                        <Input value={p.left} onChange={(e) => { const a = [...pairs]; a[i] = { ...a[i], left: e.target.value }; setPairs(a); }} placeholder="Kushoto" />
                        <span className="text-muted-foreground">↔</span>
                        <Input value={p.right} onChange={(e) => { const a = [...pairs]; a[i] = { ...a[i], right: e.target.value }; setPairs(a); }} placeholder="Kulia" />
                        <Button type="button" size="sm" variant="ghost" onClick={() => setPairs(pairs.filter((_, idx) => idx !== i))} disabled={pairs.length <= 2} className="text-destructive">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => setPairs([...pairs, { left: "", right: "" }])}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Ongeza Jozi
                  </Button>
                </div>
              )}

              <div>
                <Label>Alama</Label>
                <Input type="number" min={1} value={marks} onChange={(e) => setMarks(+e.target.value || 1)} className="font-mono-num w-24" />
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={uploading}>
                  {uploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inapakia...</> : editing ? "Sasisha" : "Ongeza"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Funga</Button>
              </div>
            </form>
          </Card>
        )}

        {questions.length === 0 && !showForm && (
          <Card className="p-12 text-center text-muted-foreground">
            <ListChecks className="h-12 w-12 mx-auto mb-3 opacity-40" />
            Bado hakuna maswali. Bonyeza "Swali Jipya" kuanza.
          </Card>
        )}

        <div className="space-y-3">
          {questions.map((q, i) => (
            <Card key={q.id} className="p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-primary/5 text-primary font-semibold">#{i + 1}</span>
                    <span className="px-2 py-0.5 rounded-full bg-muted">{TYPE_LABELS[q.question_type]}</span>
                    <span>Alama: {q.marks}</span>
                    {q.attachment_url && (
                      <a href={q.attachment_url} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/10 text-accent font-semibold hover:underline">
                        <FileText className="h-3 w-3" /> Faili
                      </a>
                    )}
                  </div>
                  <p className="font-semibold mb-2">{q.question_text}</p>
                  {q.attachment_url && /\.(png|jpe?g|gif|webp)$/i.test(q.attachment_url) && (
                    <img src={q.attachment_url} alt="kiambatisho" className="max-h-32 rounded-lg border border-border mb-2 object-contain" />
                  )}
                  {q.question_type === "mcq" && Array.isArray(q.options) && (
                    <ul className="text-sm space-y-1">
                      {(q.options as string[]).map((o, idx) => (
                        <li key={idx} className={o === q.correct_answer ? "text-accent font-semibold" : "text-muted-foreground"}>
                          {String.fromCharCode(65 + idx)}. {o} {o === q.correct_answer && "✓"}
                        </li>
                      ))}
                    </ul>
                  )}
                  {q.question_type === "short_answer" && <p className="text-sm text-accent font-semibold">Jibu: {q.correct_answer}</p>}
                  {q.question_type === "long_answer" && <p className="text-sm text-warning">Hupimwa kwa mkono na admin</p>}
                  {q.question_type === "matching" && (() => {
                    let map: Record<string, string> = {};
                    try { map = JSON.parse(q.correct_answer || "{}"); } catch {}
                    return (
                      <ul className="text-sm space-y-1">
                        {Object.entries(map).map(([l, r], idx) => (
                          <li key={idx} className="text-muted-foreground">
                            <span className="font-semibold text-foreground">{l}</span>{" ↔ "}
                            <span className="text-accent font-semibold">{r}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  })()}
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openEdit(q)}><Edit className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(q.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminQuestions;
