import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Layout from "../../components/Layout";
import { Check, ChevronRight, CircleHelp, LockKeyhole, MessageCircle, Plus, Search, Send, X } from "lucide-react";
import { lmsFetch } from "../../utils/lmsApi";

const roles = {
  admin: "Admin LMS", super_admin: "Admin LMS", admin_lms: "Admin LMS", lms_admin: "Admin LMS", lpk: "Admin LMS", akademik: "Akademik", admin_akademik: "Akademik",
  sensei: "Sensei", sensei_intensif: "Sensei", peserta_intensif: "Siswa", siswa: "Siswa",
};
const dateTime = (value) => value ? new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "";

export default function LmsDiskusi() {
  const location = useLocation();
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [topics, setTopics] = useState([]);
  const [actor, setActor] = useState({ id: null, role: "", is_teacher: false });
  const [classId, setClassId] = useState("all");
  const [selectedId, setSelectedId] = useState("");
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [replies, setReplies] = useState([]);
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [form, setForm] = useState({ class_id: "", title: "", content: "" });
  const [isCreating, setIsCreating] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingTopic, setLoadingTopic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadTopics = useCallback(async (preferredId = "") => {
    setLoadingList(true);
    setError("");
    try {
      const query = classId === "all" ? "" : `?class_id=${encodeURIComponent(classId)}`;
      const response = await lmsFetch(`/api/lms_discussions.php${query}`);
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Forum belum dapat dimuat.");
      const rows = result.data?.topics || [];
      setClasses(result.data?.classes || []);
      setTopics(rows);
      if (result.data?.actor) setActor((current) => current.id === result.data.actor.id && current.role === result.data.actor.role && current.is_teacher === result.data.actor.is_teacher ? current : result.data.actor);
      const urlTopic = new URLSearchParams(location.search).get("topic");
      const visibleUrlTopic = rows.some((topic) => String(topic.id) === String(urlTopic)) ? urlTopic : "";
      const nextId = preferredId || visibleUrlTopic || (rows.some((topic) => String(topic.id) === String(selectedId)) ? selectedId : rows[0]?.id) || "";
      setSelectedId(String(nextId));
      if (!form.class_id && result.data?.classes?.length) setForm((current) => ({ ...current, class_id: String(result.data.classes[0].id) }));
      return rows;
    } catch (err) {
      setError(err.message || "Terjadi kesalahan saat memuat forum.");
      return [];
    } finally {
      setLoadingList(false);
    }
  }, [classId, location.search, selectedId, form.class_id]);

  const loadTopic = useCallback(async (id) => {
    if (!id) { setSelectedTopic(null); setReplies([]); return; }
    setLoadingTopic(true);
    try {
      const response = await lmsFetch(`/api/lms_discussions.php?topic_id=${encodeURIComponent(id)}`);
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Diskusi tidak dapat dibuka.");
      setSelectedTopic(result.data?.topic || null);
      setReplies(result.data?.replies || []);
      if (result.data?.actor) setActor((current) => current.id === result.data.actor.id && current.role === result.data.actor.role && current.is_teacher === result.data.actor.is_teacher ? current : result.data.actor);
    } catch (err) {
      setError(err.message || "Diskusi tidak dapat dibuka.");
      setSelectedTopic(null);
      setReplies([]);
    } finally {
      setLoadingTopic(false);
    }
  }, []);

  useEffect(() => { void loadTopics(); }, [loadTopics]);
  useEffect(() => { void loadTopic(selectedId); }, [selectedId, loadTopic]);

  const filteredTopics = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    return topics.filter((topic) => `${topic.title} ${topic.content} ${topic.author_name} ${topic.class_name}`.toLocaleLowerCase("id-ID").includes(query));
  }, [topics, search]);
  const isAdmin = ["admin", "super_admin", "admin_lms", "lms_admin", "lpk", "akademik", "admin_akademik"].includes(actor.role);
  const canCloseTopic = selectedTopic?.class_status === "active" && (actor.is_teacher || Number(selectedTopic.author_user_id) === Number(actor.id));

  const selectTopic = (topic) => {
    setSelectedId(String(topic.id));
    navigate({ pathname: location.pathname, search: `?topic=${topic.id}` }, { replace: false });
  };

  const createTopic = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await lmsFetch("/api/lms_discussions.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create_topic", ...form }) });
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Diskusi gagal dibuat.");
      setForm((current) => ({ ...current, title: "", content: "" }));
      setIsCreating(false);
      await loadTopics(String(result.data.id));
      window.dispatchEvent(new Event("lms_notifications_updated"));
    } catch (err) {
      setError(err.message || "Diskusi gagal dibuat.");
    } finally {
      setSaving(false);
    }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!replyText.trim() || !selectedTopic) return;
    setSaving(true);
    setError("");
    try {
      const response = await lmsFetch("/api/lms_discussions.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reply", topic_id: selectedTopic.id, content: replyText.trim() }) });
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Tanggapan gagal dikirim.");
      setReplyText("");
      await Promise.all([loadTopic(selectedTopic.id), loadTopics(String(selectedTopic.id))]);
      window.dispatchEvent(new Event("lms_notifications_updated"));
    } catch (err) {
      setError(err.message || "Tanggapan gagal dikirim.");
    } finally {
      setSaving(false);
    }
  };

  const closeTopic = async () => {
    if (!selectedTopic) return;
    setSaving(true);
    try {
      const response = await lmsFetch("/api/lms_discussions.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "close_topic", topic_id: selectedTopic.id }) });
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Diskusi belum dapat ditutup.");
      await Promise.all([loadTopic(selectedTopic.id), loadTopics(String(selectedTopic.id))]);
    } catch (err) { setError(err.message || "Diskusi belum dapat ditutup."); }
    finally { setSaving(false); }
  };

  return <Layout>
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-700"><MessageCircle size={15} />Forum LMS</div><h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Diskusi Kelas</h1><p className="mt-1 text-sm text-slate-500">Siswa bertanya, sensei membimbing, dan admin dapat memantau percakapan kelas.</p></div>
        <button onClick={() => setIsCreating(true)} disabled={!classes.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><Plus size={17} />Buat diskusi</button>
      </header>

      {isAdmin && <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-relaxed text-blue-800"><Check size={15} className="mt-0.5 shrink-0" />Admin dapat melihat topik dan tanggapan pada seluruh kelas aktif. Sensei hanya melihat kelas yang ditugaskan; siswa melihat kelas tempat mereka terdaftar.</div>}
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <section className="grid min-h-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="flex min-h-[360px] flex-col border-b border-slate-200 lg:border-b-0 lg:border-r">
          <div className="space-y-3 border-b border-slate-100 p-4">
            <select aria-label="Pilih kelas diskusi" value={classId} onChange={(event) => setClassId(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-blue-400"><option value="all">Semua kelas saya</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <label className="relative block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari topik atau nama…" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-400" /></label>
            <p className="text-xs text-slate-500">{filteredTopics.length} topik diskusi</p>
          </div>
          <div className="max-h-[560px] flex-1 divide-y divide-slate-100 overflow-y-auto">
            {loadingList ? <p className="p-6 text-center text-sm text-slate-500">Memuat topik…</p> : filteredTopics.length === 0 ? <div className="px-5 py-12 text-center"><CircleHelp className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700">Belum ada diskusi</p><p className="mt-1 text-xs leading-relaxed text-slate-500">Mulai topik baru untuk bertanya atau berbagi materi dengan kelas.</p></div> : filteredTopics.map((topic) => <button key={topic.id} onClick={() => selectTopic(topic)} className={`w-full p-4 text-left transition hover:bg-slate-50 ${String(topic.id) === selectedId ? "bg-blue-50/70" : "bg-white"}`}>
              <span className="flex items-start justify-between gap-2"><span className="line-clamp-2 text-sm font-semibold leading-snug text-slate-800">{topic.title}</span>{(topic.status === "closed" || topic.class_status === "closed") && <LockKeyhole size={14} className="shrink-0 text-slate-400" />}</span>
              <span className="mt-1 block truncate text-xs text-slate-500">{topic.class_name} · {topic.author_name}</span>
              <span className="mt-3 flex items-center justify-between text-[11px] text-slate-400"><span>{dateTime(topic.updated_at || topic.created_at)}</span><span className="inline-flex items-center gap-1"><MessageCircle size={12} />{topic.reply_count}</span></span>
            </button>)}
          </div>
        </aside>

        <section className="flex min-h-[420px] min-w-0 flex-col">
          {!selectedTopic ? <div className="grid flex-1 place-items-center p-8 text-center"><div><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-600"><MessageCircle size={25} /></span><h2 className="mt-4 text-base font-bold text-slate-800">Pilih topik diskusi</h2><p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">Percakapan siswa dan sensei ditampilkan bersama agar admin dapat memantau diskusi kelas.</p></div></div> : <>
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
              <div className="min-w-0"><p className="text-xs font-medium text-blue-700">{selectedTopic.class_name}{selectedTopic.level ? ` · ${selectedTopic.level}` : ""}</p><h2 className="mt-1 text-lg font-bold leading-snug text-slate-900">{selectedTopic.title}</h2><p className="mt-2 text-xs text-slate-500">{selectedTopic.author_name} · {roles[selectedTopic.author_role] || selectedTopic.author_role} · {dateTime(selectedTopic.created_at)}</p></div>
              {selectedTopic.status === "closed" || selectedTopic.class_status === "closed" ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"><LockKeyhole size={13} />{selectedTopic.class_status === "closed" ? "Kelas ditutup" : "Diskusi ditutup"}</span> : canCloseTopic && <button disabled={saving} onClick={closeTopic} className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Tutup diskusi</button>}
            </header>
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {loadingTopic ? <p className="text-sm text-slate-500">Memuat percakapan…</p> : <>
                <article className="rounded-2xl bg-slate-50 p-4"><p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{selectedTopic.content}</p></article>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500"><span>Tanggapan</span><span className="rounded-full bg-slate-100 px-2 py-0.5">{replies.length}</span><span className="h-px flex-1 bg-slate-100" /></div>
                {replies.length === 0 ? <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">Belum ada tanggapan. Sensei atau teman sekelas dapat membantu menjawab.</p> : replies.map((reply) => <article key={reply.id} className="flex gap-3"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${reply.author_role?.startsWith("sensei") || reply.author_role === "admin_lms" || reply.author_role === "lms_admin" ? "bg-violet-100 text-violet-700" : "bg-blue-100 text-blue-700"}`}>{reply.author_name?.slice(0, 1)?.toUpperCase() || "?"}</span><div className="min-w-0 flex-1 rounded-2xl border border-slate-100 p-3.5"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-sm font-semibold text-slate-800">{reply.author_name}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{roles[reply.author_role] || reply.author_role}</span><span className="text-[10px] text-slate-400">{dateTime(reply.created_at)}</span></div><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{reply.content}</p></div></article>)}
              </>}
            </div>
            {selectedTopic.status === "open" && selectedTopic.class_status === "active" && <form onSubmit={sendReply} className="flex items-end gap-2 border-t border-slate-100 bg-white p-4"><textarea required rows={2} value={replyText} onChange={(event) => setReplyText(event.target.value)} placeholder="Tulis tanggapan untuk diskusi ini…" className="max-h-36 min-h-12 flex-1 resize-y rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /><button disabled={saving || !replyText.trim()} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><Send size={15} />Kirim</button></form>}
          </>}
        </section>
      </section>

      {!classes.length && !loadingList && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Belum ada kelas aktif yang dapat diakses. Siswa perlu terdaftar pada kelas dan sensei perlu memiliki penugasan kelas.</p>}

      {isCreating && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsCreating(false); }}><form onSubmit={createTopic} className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Forum kelas</p><h2 className="mt-1 text-lg font-bold text-slate-900">Mulai diskusi</h2></div><button type="button" aria-label="Tutup formulir" onClick={() => setIsCreating(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
        <div className="space-y-4 p-5"><label className="block text-sm font-semibold text-slate-700">Kelas<select required value={form.class_id} onChange={(event) => setForm((current) => ({ ...current, class_id: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal">{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="block text-sm font-semibold text-slate-700">Judul<input required maxLength={180} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="Contoh: Tanya pola kalimat Bab 3" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal outline-none focus:border-blue-400" /></label><label className="block text-sm font-semibold text-slate-700">Pertanyaan atau topik<textarea required rows={5} maxLength={10000} value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} placeholder="Jelaskan pertanyaan atau hal yang ingin didiskusikan…" className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal leading-relaxed outline-none focus:border-blue-400" /></label><p className="text-xs leading-relaxed text-slate-500">Semua siswa dan sensei pada kelas ini dapat membaca dan menanggapi. Admin LMS dapat memantau diskusi.</p></div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4"><button type="button" onClick={() => setIsCreating(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600">Batal</button><button disabled={saving} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? "Menyimpan…" : "Terbitkan diskusi"}</button></div>
      </form></div>}
    </div>
  </Layout>;
}
