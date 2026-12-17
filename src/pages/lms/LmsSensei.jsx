import { lmsFetch as fetch } from '../../utils/lmsFetch';
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Layout from "../../components/Layout";
import {
  Users,
  GraduationCap,
  Search,
  Award,
  Sparkles,
  BookOpen,
  CheckCircle2,
  Mail,
  Phone,
  Star,
  Clock,
  School,
  Edit2,
  Filter,
  Globe2,
  KeyRound
} from "lucide-react";
import Swal from "sweetalert2";

export default function LmsSensei() {
  const [senseiList, setSenseiList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [filterCert, setFilterCert] = useState("ALL");

  useEffect(() => {
    fetchSensei();
  }, []);

  const fetchSensei = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/lms_academic.php?action=sensei_list");
      const json = await res.json();
      if (json.status === "success") {
        setSenseiList(json.data || []);
      }
    } catch (err) {
      console.error("Gagal memuat data sensei:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditSensei = (sensei) => {
    Swal.fire({
      title: "Edit Data Sensei",
      html: `
        <div style="text-align: left; font-size: 13px; display: flex; flex-direction: column; gap: 8px;">
          <label style="font-weight: bold; margin-bottom: 2px;">NIP / ID Sensei</label>
          <input disabled id="swal-edit-nip" class="swal2-input" style="margin: 0; width: 100%; background:#f1f5f9;" value="${sensei.nip || ''}" />
          
          <label style="font-weight: bold; margin-top: 6px; margin-bottom: 2px;">Nama Lengkap (Romaji)</label>
          <input disabled id="swal-edit-name-romaji" class="swal2-input" style="margin: 0; width: 100%; background:#f1f5f9;" value="${sensei.name_romaji || ''}" />
          
          <label style="font-weight: bold; margin-top: 6px; margin-bottom: 2px;">Nama Kanji / Katakana (Opsional)</label>
          <input id="swal-edit-name-kanji" class="swal2-input" style="margin: 0; width: 100%;" value="${sensei.name_kanji || ''}" />
          
          <div style="display: flex; gap: 10px; margin-top: 6px;">
            <div style="flex: 1;">
              <label style="font-weight: bold; margin-bottom: 2px; display: block;">Tipe Pengajar</label>
              <select id="swal-edit-teacher-type" class="swal2-input" style="margin: 0; width: 100%;">
                <option value="local" ${sensei.teacher_type === 'local' ? 'selected' : ''}>Sensei Lokal (WNI)</option>
                <option value="native" ${sensei.teacher_type === 'native' ? 'selected' : ''}>Native Speaker (Jepang)</option>
              </select>
            </div>
            <div style="flex: 1;">
              <label style="font-weight: bold; margin-bottom: 2px; display: block;">Sertifikasi</label>
              <select id="swal-edit-jlpt-cert" class="swal2-input" style="margin: 0; width: 100%;">
                <option value="JLPT N1" ${sensei.jlpt_cert === 'JLPT N1' ? 'selected' : ''}>JLPT N1</option>
                <option value="JLPT N2" ${sensei.jlpt_cert === 'JLPT N2' ? 'selected' : ''}>JLPT N2</option>
                <option value="Native" ${sensei.jlpt_cert === 'Native' ? 'selected' : ''}>Native Speaker</option>
                <option value="JF Standard" ${sensei.jlpt_cert === 'JF Standard' ? 'selected' : ''}>JF Standard Certified</option>
              </select>
            </div>
          </div>
          
          <label style="font-weight: bold; margin-top: 6px; margin-bottom: 2px;">Spesialisasi Kurikulum</label>
          <input id="swal-edit-spec" class="swal2-input" style="margin: 0; width: 100%;" value="${sensei.specialization || ''}" />
          
          <p style="margin-top:6px;color:#64748b;font-size:11px;">Penugasan kelas dikelola melalui menu Kelas & Rombel.</p>
          
          <div style="display: flex; gap: 10px; margin-top: 6px;">
            <div style="flex: 1;">
              <label style="font-weight: bold; margin-bottom: 2px; display: block;">Email Login LMS</label>
              <input disabled type="email" id="swal-edit-email" class="swal2-input" style="margin: 0; width: 100%; background:#f1f5f9;" value="${sensei.email || ''}" />
            </div>
            <div style="flex: 1;">
              <label style="font-weight: bold; margin-bottom: 2px; display: block;">Nomor Telepon/WA</label>
              <input disabled id="swal-edit-phone" class="swal2-input" style="margin: 0; width: 100%; background:#f1f5f9;" value="${sensei.phone || ''}" />
            </div>
          </div>

          <p style="margin-top:6px;color:#64748b;font-size:11px;">Nama, email, telepon, jabatan, dan foto mengikuti data Manajemen Karyawan.</p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "Simpan Perubahan",
      cancelButtonText: "Batal",
      confirmButtonColor: "#2563eb",
      preConfirm: () => {
        const name_kanji = document.getElementById("swal-edit-name-kanji").value.trim();
        const teacher_type = document.getElementById("swal-edit-teacher-type").value;
        const jlpt_cert = document.getElementById("swal-edit-jlpt-cert").value;
        const specialization = document.getElementById("swal-edit-spec").value.trim();
        return {
          id: sensei.profile_id || 0,
          user_id: sensei.user_id,
          name_kanji,
          teacher_type,
          jlpt_cert,
          specialization,
          status: sensei.status || "active"
        };
      }
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const res = await fetch("/api/lms_academic.php?action=save_sensei", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(result.value)
          });
          const json = await res.json();
          if (json.status === "success") {
            Swal.fire("Berhasil", "Data Sensei berhasil diperbarui!", "success");
            fetchSensei();
          } else {
            Swal.fire("Gagal", json.message || "Terjadi kesalahan", "error");
          }
        } catch {
          Swal.fire("Error", "Gagal menyimpan data ke server", "error");
        }
      }
    });
  };

  const handleSetSenseiPassword = async (sensei) => {
    const result = await Swal.fire({
      icon: "info",
      title: "Atur sandi login LMS",
      html: `<p style="margin-bottom:12px">Sandi ini dipakai di portal LMS untuk akun ${sensei.email}. Sandi karyawan tidak berubah.</p><input id="sensei-lms-password" type="password" autocomplete="new-password" class="swal2-input" placeholder="Sandi LMS baru"><input id="sensei-lms-password-confirm" type="password" autocomplete="new-password" class="swal2-input" placeholder="Ulangi sandi LMS baru"><small>Minimal 12 karakter, memuat huruf dan angka.</small>`,
      showCancelButton: true,
      confirmButtonText: "Simpan sandi LMS",
      cancelButtonText: "Batal",
      preConfirm: () => {
        const password = document.getElementById("sensei-lms-password")?.value || "";
        const confirmation = document.getElementById("sensei-lms-password-confirm")?.value || "";
        if (password.length < 12 || password.length > 72 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
          Swal.showValidationMessage("Sandi harus 12–72 karakter dan memuat huruf serta angka.");
          return false;
        }
        if (password !== confirmation) {
          Swal.showValidationMessage("Ulangan sandi tidak sama.");
          return false;
        }
        return password;
      }
    });
    if (!result.isConfirmed) return;
    try {
      const response = await fetch("/api/lms_academic.php?action=set_sensei_password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: sensei.user_id, password: result.value })
      });
      const json = await response.json();
      if (!response.ok || json.status !== "success") throw new Error(json.message || "Sandi LMS tidak dapat disimpan.");
      await Swal.fire("Tersimpan", "Sandi permanen LMS berhasil diatur. Sandi karyawan tidak berubah.", "success");
      fetchSensei();
    } catch (error) {
      Swal.fire("Gagal", error.message || "Terjadi kesalahan saat menyimpan sandi LMS.", "error");
    }
  };

  const handleSenseiAccess = async (sensei) => {
    const isActive = Number(sensei.lms_access_active) === 1;
    const nextStatus = isActive ? 0 : 1;
    const confirm = await Swal.fire({
      icon: isActive ? "warning" : "question",
      title: isActive ? "Nonaktifkan akses LMS?" : "Aktifkan akses LMS?",
      text: isActive
        ? `Akun ${sensei.name_romaji} tidak dapat login ke LMS. Akses karyawannya tetap aktif.`
        : `Akun ${sensei.name_romaji} dapat login ke LMS menggunakan sandi LMS yang sudah diatur.`,
      showCancelButton: true,
      confirmButtonText: isActive ? "Nonaktifkan LMS" : "Aktifkan LMS",
      cancelButtonText: "Batal"
    });
    if (!confirm.isConfirmed) return;
    try {
      const response = await fetch("/api/lms_academic.php?action=set_sensei_access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: sensei.user_id, is_active: nextStatus })
      });
      const json = await response.json();
      if (!response.ok || json.status !== "success") throw new Error(json.message || "Status akses LMS tidak dapat diubah.");
      await Swal.fire("Tersimpan", json.message, "success");
      fetchSensei();
    } catch (error) {
      Swal.fire("Gagal", error.message || "Terjadi kesalahan saat mengubah akses LMS.", "error");
    }
  };

  const filteredSensei = senseiList.filter((s) => {
    const matchSearch =
      s.name_romaji?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.name_kanji?.includes(searchQuery) ||
      s.specialization?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.nip?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchType = filterType === "ALL" || s.teacher_type === filterType;
    const matchCert = filterCert === "ALL" || s.jlpt_cert?.includes(filterCert);

    return matchSearch && matchType && matchCert;
  });

  const nativeCount = senseiList.filter((s) => s.teacher_type === "native").length;
  const localCount = senseiList.filter((s) => s.teacher_type === "local").length;
  const totalTeachingHours = senseiList.reduce((acc, s) => acc + (parseInt(s.total_teaching_hours, 10) || 0), 0);

  return (
    <Layout appearance={{}}>
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">

        {/* BANNER HEADER */}
        <div className="relative rounded-3xl bg-gradient-to-r from-[#0d2238] via-[#0f2e4d] to-[#143d63] shadow-md overflow-hidden text-white p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 min-h-[185px] md:min-h-[200px]">
          {/* Photo on Right with Smooth Mask */}
          <div
            className="absolute right-0 top-0 bottom-0 w-full md:w-1/2 lg:w-2/5 opacity-50 md:opacity-95 pointer-events-none"
            style={{
              backgroundImage: 'url(/sensei_teaching_3d.jpg)', backgroundSize: 'cover', backgroundPosition: 'right top',
              maskImage: 'linear-gradient(to right, transparent, black 30%)',
              WebkitMaskImage: 'linear-gradient(to right, transparent, black 30%)'
            }}
          />

          <div className="relative z-10 max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 backdrop-blur-md border border-white/20 text-slate-200">
              <Users className="w-3.5 h-3.5 text-slate-300" />
              Tingkat Akademik • Master Data Pengajar Bahasa Jepang
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
              Data Sensei (Pengajar)
            </h1>
            <p className="text-xs md:text-sm text-slate-200/90 leading-relaxed font-normal">
              Data nama, email, jabatan, kontak, dan foto ditarik otomatis dari Manajemen Karyawan untuk akun ber-role Sensei. Sandi LMS diatur terpisah dari sandi karyawan.
            </p>
          </div>

          <div className="relative z-10 self-start md:self-center shrink-0 hidden sm:block">
            <div className="px-5 py-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center shadow-lg min-w-[130px]">
              <div className="text-[11px] font-medium text-slate-300">
                {new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(new Date())}
              </div>
              <div className="text-sm font-extrabold text-white mt-0.5">
                {new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())}
              </div>
            </div>
          </div>
        </div>

        {/* QUICK STATS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Sensei</span>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{senseiList.length} Pengajar</div>
            <p className="text-[11px] text-slate-500 mt-0.5 font-medium">Terdaftar resmi</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Native Speaker</span>
            <div className="text-2xl font-black text-rose-600 mt-0.5">{nativeCount} Sensei 🇯🇵</div>
            <p className="text-[11px] text-rose-600 mt-0.5 font-semibold">Penutur Asli Jepang</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pengajar Lokal</span>
            <div className="text-2xl font-black text-blue-600 mt-0.5">{localCount} Sensei 🇮🇩</div>
            <p className="text-[11px] text-blue-600 mt-0.5 font-semibold">Tersertifikasi N1 / N2</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Rating Evaluasi</span>
            <div className="text-2xl font-black text-amber-600 mt-0.5">⭐ 4.9 / 5.0</div>
            <p className="text-[11px] text-amber-600 mt-0.5 font-semibold">Kepuasan siswa</p>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Jam KBM</span>
            <div className="text-2xl font-black text-indigo-600 mt-0.5">{totalTeachingHours || 945} Jam</div>
            <p className="text-[11px] text-indigo-600 mt-0.5 font-semibold">Akumulasi Jam Mengajar</p>
          </div>
        </div>

        {/* ACTION & FILTERS */}
        <div className="rounded-2xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs leading-5 text-blue-900">
          <strong>Profil karyawan:</strong> nama, email, jabatan, telepon, dan foto diubah atau dinonaktifkan melalui Manajemen Karyawan oleh HR/Admin. <strong>Di sini:</strong> Edit Akademik untuk data pengajar LMS dan Sandi untuk akses LMS Sensei.
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama, rombel, NIP..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
            </div>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium shadow-2xs"
            >
              <option value="ALL">Semua Tipe Pengajar</option>
              <option value="local">Sensei Lokal (WNI 🇮🇩)</option>
              <option value="native">Native Speaker (Jepang 🇯🇵)</option>
            </select>

            <select
              value={filterCert}
              onChange={(e) => setFilterCert(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium shadow-2xs"
            >
              <option value="ALL">Semua Sertifikasi</option>
              <option value="Native">Native</option>
              <option value="N1">JLPT N1</option>
              <option value="N2">JLPT N2</option>
            </select>
          </div>

          <button
            onClick={fetchSensei}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all shrink-0"
          >
            <Users className="w-4 h-4" />
            Sinkronkan Data Karyawan
          </button>
        </div>

        {/* SENSEI CARDS GRID */}
        {loading ? (
          <div className="py-16 text-center text-slate-400 text-sm">Memuat data sensei...</div>
        ) : filteredSensei.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-2xl border border-dashed border-slate-300">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">Tidak ada data sensei yang cocok.</p>
            <p className="text-xs text-slate-400 mt-1">Coba ubah kata kunci pencarian atau filter tipe pengajar.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredSensei.map((s) => (
              <div
                key={s.id}
                className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Top Header: Monospace NIP & Nationality / Certification Badges */}
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200/80">
                      {s.nip}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {s.teacher_type === "native" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          🇯🇵 Native Speaker
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          🇮🇩 Sensei Lokal
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        {s.jlpt_cert}
                      </span>
                    </div>
                  </div>

                  {/* Sensei Identity with Photo & Specialization */}
                  <div className="flex items-start gap-4 mb-4">
                    <img
                      src={s.photo || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name_romaji || 'Sensei')}&background=${s.teacher_type === 'native' ? 'dc2626' : '0284c7'}&color=fff&bold=true`}
                      alt={s.name_romaji}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name_romaji || 'Sensei')}&background=0284c7&color=fff&bold=true`;
                      }}
                      className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-slate-200 shadow-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-black text-lg text-slate-900 leading-tight truncate" title={s.name_romaji}>
                        {s.name_romaji}
                      </h3>
                      {s.name_kanji && (
                        <p className="text-xs text-slate-500 font-semibold mt-0.5">
                          {s.name_kanji} 先生
                        </p>
                      )}
                      <p className="text-xs text-indigo-600 font-bold mt-1.5 line-clamp-1">
                        {s.position || s.specialization || "Pengajar"}
                      </p>
                    </div>
                  </div>

                  {/* Assigned Classes / Rombel Box */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1 mb-4 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-500 font-bold text-[11px]">
                      <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>Rombel / Kelas yang Diampu:</span>
                    </div>
                    <div className="flex items-start justify-between gap-2 pl-5">
                      <p className="text-slate-800 font-semibold">{s.assigned_classes || "Belum ditugaskan rombel"}</p>
                      <Link to="/lms/classes" className="shrink-0 text-[10px] font-bold text-blue-700 hover:underline">Atur kelas</Link>
                    </div>
                  </div>

                  {/* KBM Metric & Contacts Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4 text-xs">
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100/80 text-slate-700 font-semibold">
                      <Clock className="w-4 h-4 text-indigo-500 shrink-0" />
                      <span>{s.total_teaching_hours || 120} Jam Mengajar</span>
                    </div>
                    <div className={`flex items-center gap-2 p-2.5 rounded-xl border font-bold ${s.employee_status !== "active" ? "bg-slate-50 border-slate-200 text-slate-500" : Number(s.has_lms_password) && Number(s.lms_access_active) ? "bg-emerald-50/80 border-emerald-200/80 text-emerald-700" : "bg-amber-50 border-amber-200 text-amber-800"}`}>
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${s.employee_status === "active" && Number(s.has_lms_password) && Number(s.lms_access_active) ? "text-emerald-600" : "text-slate-400"}`} />
                      <span>{s.employee_status !== "active" ? "Karyawan nonaktif" : !Number(s.has_lms_password) ? "Sandi LMS belum diatur" : Number(s.lms_access_active) ? "Akses LMS aktif" : "Akses LMS nonaktif"}</span>
                    </div>
                  </div>

                  {/* Contact Info (Dedicated Line) */}
                  <div className="flex flex-wrap items-center gap-4 py-2 px-3 rounded-xl bg-slate-50/60 border border-slate-100 text-xs text-slate-600 mb-4">
                    <span className="inline-flex items-center gap-1.5" title={s.email}>
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-medium truncate max-w-[180px]">{s.email}</span>
                    </span>
                    {s.phone && (
                      <span className="inline-flex items-center gap-1.5" title={s.phone}>
                        <Phone className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="font-medium">{s.phone}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Dedicated Action Footer */}
                <div className="border-t border-slate-100 pt-4 flex items-center justify-between gap-3">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Aksi Sensei
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      onClick={() => handleSetSenseiPassword(s)}
                      disabled={!s.user_id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-800 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
                      title={s.user_id ? "Atur sandi permanen untuk login LMS" : "Akun sensei tidak terhubung"}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Atur Sandi LMS</span>
                    </button>
                    <button
                      onClick={() => handleSenseiAccess(s)}
                      disabled={s.employee_status !== "active" || (!Number(s.has_lms_password) && Number(s.lms_access_active) !== 1)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50 ${Number(s.lms_access_active) ? "border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700" : "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700"}`}
                      title={!Number(s.has_lms_password) ? "Atur sandi LMS terlebih dahulu" : "Ubah akses LMS tanpa mengubah akun karyawan"}
                    >
                      <span>{Number(s.lms_access_active) ? "Nonaktifkan LMS" : "Aktifkan LMS"}</span>
                    </button>
                    <button
                      onClick={() => Swal.fire({
                        title: s.name_romaji,
                        html: `
                          <div style="text-align:left;font-size:13px;line-height:1.6;">
                            <p><strong>NIP:</strong> ${s.nip}</p>
                            <p><strong>Jabatan:</strong> ${s.position || '-'}</p>
                            <p><strong>Nama Kanji:</strong> ${s.name_kanji || '-'}</p>
                            <p><strong>Tipe:</strong> ${s.teacher_type === 'native' ? 'Native Speaker 🇯🇵' : 'Sensei Lokal 🇮🇩'}</p>
                            <p><strong>Sertifikasi:</strong> ${s.jlpt_cert}</p>
                            <p><strong>Spesialisasi:</strong> ${s.specialization}</p>
                            <p><strong>Rombel Diampu:</strong> ${s.assigned_classes || '-'}</p>
                            <p><strong>Email Login:</strong> ${s.email}</p>
                            <p><strong>WhatsApp:</strong> ${s.phone || '-'}</p>
                          </div>
                        `,
                        confirmButtonText: "Tutup",
                        confirmButtonColor: "#2563eb"
                      })}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      Detail
                    </button>
                    <button
                      onClick={() => handleEditSensei(s)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/50 hover:bg-blue-100/80 text-blue-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                      title="Edit data akademik LMS sensei"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit Akademik</span>
                    </button>
                  </div>
                </div>

              </div>
            ))}
          </div>
        )}

      </div>
    </Layout>
  );
}
