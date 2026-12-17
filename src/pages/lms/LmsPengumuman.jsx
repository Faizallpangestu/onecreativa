import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Layout from "../../components/Layout";
import { Bell, CalendarDays, Megaphone, Plus, Search, X } from "lucide-react";
import { lmsFetch } from "../../utils/lmsApi";

const categories = ["Semua", "Penting", "Akademik", "Kegiatan", "Jadwal", "Beasiswa", "Lainnya"];
const emptyForm = { title: "", content: "", type: "Akademik" };

export default function LmsPengumuman() {
  const [items, setItems] = useState([]);
  const [canManage, setCanManage] = useState(false);
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await lmsFetch("/api/lms_announcements.php");
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Pengumuman belum dapat dimuat.");
      setItems(Array.isArray(result.data) ? result.data : []);
      setCanManage(Boolean(result.can_manage));
    } catch (err) {
      setError(err.message || "Terjadi kesalahan saat memuat pengumuman.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const announcementId = new URLSearchParams(location.search).get("announcement");
    if (announcementId && items.length) setSelected(items.find((item) => String(item.id) === announcementId) || null);
  }, [items, location.search]);

  const filteredItems = useMemo(() => items.filter((item) => {
    const matchesCategory = activeCategory === "Semua" || item.type === activeCategory;
    const query = search.trim().toLocaleLowerCase("id-ID");
    const matchesSearch = !query || `${item.title} ${item.content} ${item.type}`.toLocaleLowerCase("id-ID").includes(query);
    return matchesCategory && matchesSearch;
  }), [items, activeCategory, search]);

  const submitAnnouncement = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await lmsFetch("/api/lms_announcements.php", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Pengumuman gagal diterbitkan.");
      setForm(emptyForm);
      setIsCreating(false);
      await load();
      window.dispatchEvent(new Event("lms_notifications_updated"));
    } catch (err) {
      setError(err.message || "Pengumuman gagal diterbitkan.");
    } finally {
      setSaving(false);
    }
  };

  const openAnnouncement = (item) => {
    setSelected(item);
    navigate({ pathname: location.pathname, search: `?announcement=${item.id}` }, { replace: false });
  };

  const closeAnnouncement = () => {
    setSelected(null);
    if (location.search) navigate(location.pathname, { replace: true });
  };

  return <Layout>
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Megaphone size={21} /></span>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Informasi LMS</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Pengumuman</h1><p className="mt-1 text-sm text-slate-500">Informasi akademik dan kegiatan terbaru untuk siswa dan sensei.</p></div>
        </div>
        {canManage && <button onClick={() => setIsCreating(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Plus size={17} />Buat pengumuman</button>}
      </header>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <section className="flex flex-col gap-3 sm:flex-row">
        <label className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari pengumuman…" className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
        <div className="flex gap-2 overflow-x-auto pb-1">{categories.map((category) => <button key={category} onClick={() => setActiveCategory(category)} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition ${activeCategory === category ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{category}</button>)}</div>
      </section>

      <section className="space-y-3">
        {loading ? <div className="rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center text-sm text-slate-500">Memuat pengumuman…</div> : filteredItems.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center"><Bell className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700">Belum ada pengumuman di kategori ini</p><p className="mt-1 text-xs text-slate-500">Pengumuman baru akan tampil di sini dan masuk ke lonceng notifikasi.</p></div> : filteredItems.map((item) => (
          <button key={item.id} onClick={() => openAnnouncement(item)} className="group flex w-full flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-blue-200 hover:shadow-md sm:flex-row sm:items-start sm:justify-between">
            <span className="min-w-0 flex-1"><span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">{item.type || "Informasi"}</span><span className="mt-2 block text-base font-bold text-slate-900 group-hover:text-blue-700">{item.title}</span><span className="mt-1 line-clamp-2 block whitespace-pre-line text-sm leading-relaxed text-slate-600">{item.content}</span></span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-slate-400"><CalendarDays size={14} />{item.created_at ? new Date(item.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : ""}</span>
          </button>
        ))}
      </section>

      {selected && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeAnnouncement(); }}>
        <article role="dialog" aria-modal="true" aria-labelledby="announcement-title" className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6"><div><span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">{selected.type || "Informasi"}</span><h2 id="announcement-title" className="mt-2 text-xl font-bold text-slate-900">{selected.title}</h2><p className="mt-1 text-xs text-slate-500">{selected.created_at ? new Date(selected.created_at).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" }) : ""}</p></div><button aria-label="Tutup pengumuman" onClick={closeAnnouncement} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button></div>
          <div className="max-h-[65vh] overflow-y-auto p-5 sm:p-6"><p className="whitespace-pre-line text-sm leading-7 text-slate-700">{selected.content}</p></div>
        </article>
      </div>}

      {isCreating && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsCreating(false); }}>
        <form onSubmit={submitAnnouncement} className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Admin LMS</p><h2 className="mt-1 text-lg font-bold text-slate-900">Buat pengumuman</h2></div><button type="button" aria-label="Tutup formulir" onClick={() => setIsCreating(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
          <div className="space-y-4 p-5">
            <label className="block text-sm font-semibold text-slate-700">Judul<input required maxLength={255} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" placeholder="Contoh: Jadwal UKOM kelas N5" /></label>
            <label className="block text-sm font-semibold text-slate-700">Kategori<select value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-blue-400">{categories.filter((category) => category !== "Semua").map((category) => <option key={category}>{category}</option>)}</select></label>
            <label className="block text-sm font-semibold text-slate-700">Isi pengumuman<textarea required maxLength={10000} rows={6} value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal leading-relaxed outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" placeholder="Tulis informasi yang perlu diketahui siswa dan sensei…" /></label>
            <p className="text-xs text-slate-500">Setelah diterbitkan, pengumuman akan masuk ke lonceng notifikasi akun LMS.</p>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4"><button type="button" onClick={() => setIsCreating(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Batal</button><button disabled={saving} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? "Menerbitkan…" : "Terbitkan"}</button></div>
        </form>
      </div>}
    </div>
  </Layout>;
}
