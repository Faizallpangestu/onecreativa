import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import ModuleFrame, { FormField, fieldClass } from '../../components/ModuleFrame';
import { moduleApi, moduleDate } from '../../utils/moduleApi';

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });

export default function LmsEnrollment() {
  const [params, setParams] = useSearchParams();
  const classId = params.get('class_id') || '';
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await moduleApi('relationships'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const activeClasses = (data?.classes || []).filter(item => item.status === 'active');
  const activeClassIds = new Set(activeClasses.map(item => String(item.id)));
  const currentDate = today();
  const searchTerm = search.trim().toLocaleLowerCase('id-ID');
  const activeEnrollments = (data?.enrollments || [])
    .filter(item => {
      const joinedOn = String(item.joined_on || '').slice(0, 10);
      const leftOn = item.left_on ? String(item.left_on).slice(0, 10) : '';
      return item.status === 'active'
        && activeClassIds.has(String(item.class_id))
        && Boolean(joinedOn)
        && joinedOn <= currentDate
        && (!leftOn || leftOn >= currentDate)
        && (!classId || String(item.class_id) === classId);
    })
    .filter(item => {
      if (!searchTerm) return true;
      return [
        item.student_name,
        item.student_nis,
        item.student_id,
        item.student_level,
        item.student_batch,
      ].some(value => String(value || '').toLocaleLowerCase('id-ID').includes(searchTerm));
    })
    .sort((a, b) => String(a.student_name || '').localeCompare(String(b.student_name || ''), 'id')
      || String(a.class_name || '').localeCompare(String(b.class_name || ''), 'id'));

  const studentCount = new Set(activeEnrollments.map(item => String(item.student_id))).size;
  const classCount = new Set(activeEnrollments.map(item => String(item.class_id))).size;

  function changeClass(value) {
    const nextParams = new URLSearchParams(params);
    if (value) nextParams.set('class_id', value);
    else nextParams.delete('class_id');
    setParams(nextParams);
  }

  return (
    <ModuleFrame
      compact
      title="Siswa Aktif per Kelas"
      description="Cari siswa dan lihat kelas tempat mereka sedang belajar."
      error={error}
      loading={loading}
      refresh={refresh}
    >
      {data?.can_manage && (
        <div className="mx-auto max-w-5xl space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Filter kelas">
                <select
                  className={fieldClass}
                  value={classId}
                  onChange={event => changeClass(event.target.value)}
                >
                  <option value="">Semua kelas aktif</option>
                  {activeClasses.map(item => (
                    <option key={item.id} value={item.id}>{item.name} · {item.batch || 'Tanpa angkatan'}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Cari siswa">
                <span className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    type="search"
                    className={`${fieldClass} pl-9`}
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    placeholder="Nama, NIS, level, atau batch"
                    aria-label="Cari siswa berdasarkan nama, NIS, level, atau batch"
                  />
                </span>
              </FormField>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-600" aria-live="polite">
                Menampilkan <strong className="text-slate-900">{activeEnrollments.length}</strong> penempatan aktif dari{' '}
                <strong className="text-slate-900">{studentCount}</strong> siswa di{' '}
                <strong className="text-slate-900">{classCount}</strong> kelas
              </p>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Nama siswa</th>
                    <th scope="col" className="px-4 py-3">NIS</th>
                    <th scope="col" className="px-4 py-3">Kelas</th>
                    <th scope="col" className="px-4 py-3">Level</th>
                    <th scope="col" className="px-4 py-3">Batch siswa</th>
                    <th scope="col" className="px-4 py-3">Mulai belajar</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {activeEnrollments.length ? activeEnrollments.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{item.student_name}</td>
                      <td className="px-4 py-3">{item.student_nis || '—'}</td>
                      <td className="px-4 py-3 font-medium">{item.class_name}</td>
                      <td className="px-4 py-3">{item.student_level || '—'}</td>
                      <td className="px-4 py-3">{item.student_batch || '—'}</td>
                      <td className="px-4 py-3">{moduleDate(item.joined_on)}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Aktif</span>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan="7" className="px-4 py-10 text-center text-slate-600">
                        Tidak ada siswa aktif yang cocok dengan filter ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </ModuleFrame>
  );
}
