import { useNavigate } from 'react-router-dom';
import { GraduationCap, Plus, RefreshCw } from 'lucide-react';
import { normalizeRole } from '../utils/roleAccess';

const ADMIN_ROLES = ['admin_lms', 'lms_admin', 'lpk', 'akademik', 'admin_akademik', 'admin', 'super_admin'];

function currentRole() {
  try {
    return normalizeRole(JSON.parse(localStorage.getItem('user') || 'null')?.role_name);
  } catch {
    return '';
  }
}

/**
 * Empty state ketika akun belum memiliki kelas LMS.
 * Menampilkan tombol aksi yang jelas agar halaman tidak terlihat "kosong / error".
 */
export default function LmsNoClassNotice({ feature = 'fitur ini', onRefresh, loading = false }) {
  const navigate = useNavigate();
  const role = currentRole();
  const isAdmin = ADMIN_ROLES.includes(role);
  const isSensei = role.startsWith('sensei');

  const message = isAdmin
    ? `Belum ada kelas aktif. Buat kelas terlebih dahulu agar ${feature} dapat dikelola.`
    : isSensei
      ? `Anda belum ditugaskan ke kelas mana pun. Hubungi Admin LMS agar ${feature} dapat digunakan.`
      : `Anda belum terdaftar di kelas aktif. Hubungi Admin LMS agar ${feature} dapat diakses.`;

  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center shadow-2xs">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-[#1d4ed8]">
        <GraduationCap className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="text-base font-bold text-slate-900">Belum ada kelas</h2>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-500">{message}</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {isAdmin && (
          <button
            type="button"
            onClick={() => navigate('/lms/classes')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#0c2e59] to-[#1a56db] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-[#0a2547] hover:to-[#1648b8]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Buat Kelas
          </button>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => navigate('/lms/enrollment')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            Atur Siswa per Kelas
          </button>
        )}
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" /> Muat ulang
          </button>
        )}
      </div>
    </section>
  );
}
