import { useEffect, useState } from 'react';
import ModuleFrame, { FormField, fieldClass } from '../../components/ModuleFrame';
import useLmsClassroom from '../../hooks/useLmsClassroom';
import { moduleApi } from '../../utils/moduleApi';

const statusLabels = { not_started: 'Belum mulai', in_progress: 'Dalam proses', achieved: 'Tercapai', mastered: 'Dikuasai' };
const statusClasses = {
  not_started: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-amber-50 text-amber-800',
  achieved: 'bg-emerald-50 text-emerald-800',
  mastered: 'bg-blue-50 text-blue-800',
};
const categoryLabels = {
  Interpersonal: 'Komunikasi sehari-hari',
  'Interpretive Reading': 'Memahami bacaan',
  'Interpretive Listening': 'Memahami informasi lisan',
  'Workplace Communication': 'Komunikasi di tempat kerja',
  'Presentational Speaking': 'Berbicara dan menyampaikan informasi',
};

function getCategoryLabel(category) {
  return categoryLabels[category] || category || 'Kompetensi lainnya';
}

export default function LmsCanDo() {
  const { classes, classroom, classId, loading, error, selectClass } = useLmsClassroom();
  const [student, setStudent] = useState('');
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const key = classId + ':' + student + ':' + attempt;
  const current = result?.key === key ? result : null;

  useEffect(() => {
    if (!classId) return;
    let active = true;
    const endpoint = 'lms_competencies?class_id=' + encodeURIComponent(classId) + (student ? '&student_id=' + encodeURIComponent(student) : '');
    moduleApi(endpoint).then(data => {
      if (active) setResult({ key, data });
    }).catch(err => {
      if (active) setResult({ key, error: err.message });
    });
    return () => { active = false; };
  }, [classId, student, key]);

  async function save(competencyId, status) {
    setSaving(true);
    setSaveError('');
    setNotice('');
    try {
      await moduleApi('lms_competencies', 'post', { class_id: classId, student_id: student, competency_id: competencyId, status });
      setNotice('Capaian siswa tersimpan.');
      setAttempt(value => value + 1);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const targets = current?.data?.targets || [];
  const classStudents = current?.data?.students || [];
  const trackedStudent = Boolean(classroom?.can_complete || (classroom?.can_manage && student));
  const achievedCount = targets.filter(item => ['achieved', 'mastered'].includes(item.status)).length;
  const progress = targets.length ? Math.round((achievedCount / targets.length) * 100) : 0;

  return (
    <ModuleFrame
      compact
      title="Kompetensi Siswa"
      description="Lihat kemampuan bahasa yang ditargetkan pada level kelas dan tandai kemajuan setiap siswa."
      loading={loading || Boolean(classId && !current)}
      error={saveError || current?.error || error}
      refresh={() => setAttempt(value => value + 1)}
    >
      <div className="space-y-4">
        {classes.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Kelas">
                <select
                  className={fieldClass}
                  value={classId}
                  onChange={event => {
                    setStudent('');
                    setNotice('');
                    setSaveError('');
                    selectClass(event.target.value);
                  }}
                >
                  {!classes.some(item => String(item.id) === classId) && <option value="">Pilih kelas</option>}
                  {classes.map(item => <option key={item.id} value={item.id}>{item.name} · {item.level || 'Level belum diatur'}</option>)}
                </select>
              </FormField>
              {classroom?.can_manage && (
                <FormField label="Siswa">
                  <select
                    className={fieldClass}
                    value={student}
                    disabled={saving || !classStudents.length}
                    onChange={event => {
                      setStudent(event.target.value);
                      setNotice('');
                      setSaveError('');
                    }}
                  >
                    <option value="">Pilih siswa</option>
                    {classStudents.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </FormField>
              )}
            </div>
            {classroom?.can_manage && current?.data && !classStudents.length ? (
              <p className="text-sm text-amber-800">Belum ada siswa aktif yang terdaftar di kelas ini. Tambahkan siswa melalui Enrollment untuk mulai mencatat kompetensi.</p>
            ) : classroom?.can_manage && !student ? (
              <p className="text-sm text-slate-600">Pilih siswa untuk melihat target kompetensi dan memperbarui statusnya.</p>
            ) : null}
          </section>
        )}

        {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {!loading && !error && !classes.length && (
          <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Belum ada kelas untuk ditampilkan.</p>
        )}

        {classroom?.can_manage && !student && current?.data && (
          <section className="rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:p-6">
            <h2 className="font-bold text-blue-950">Mulai dengan memilih siswa</h2>
            <p className="mt-1 text-sm leading-relaxed text-blue-900">Pilih siswa di atas. Setelah itu, target kompetensi dan status capaian siswa tersebut akan tampil di halaman ini.</p>
          </section>
        )}

        {current?.data && !(classroom?.can_manage && !student) && (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-blue-800">
                    {classroom.class.name} · {classroom.class.level || 'Level belum diatur'}
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-950">
                    {trackedStudent ? 'Kemajuan kompetensi' : 'Target kompetensi kelas'}
                  </h2>
                </div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
                  Target kemampuan bahasa
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-600">Jumlah target kemampuan</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">{targets.length}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-600">{trackedStudent ? 'Sudah tercapai' : 'Level kelas'}</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    {trackedStudent ? `${achievedCount} / ${targets.length}` : classroom.class.level || 'Belum diatur'}
                  </p>
                  {trackedStudent && targets.length > 0 && (
                    <div className="mt-2">
                      <progress className="h-2 w-full accent-blue-700" aria-label="Progres target kemampuan" value={achievedCount} max={targets.length} />
                      <p className="mt-1 text-xs text-slate-600">{progress}% tercapai</p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {targets.length ? [...new Set(targets.map(item => item.category || 'Kompetensi lainnya'))].map(category => {
              const categoryTargets = targets.filter(item => (item.category || 'Kompetensi lainnya') === category);
              return (
                <section key={category} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                    <h3 className="font-bold text-slate-900">{getCategoryLabel(category)}</h3>
                    <span className="text-xs font-semibold text-slate-600">{categoryTargets.length} target</span>
                  </div>
                  <ul className="divide-y divide-slate-100 px-4 sm:px-5">
                    {categoryTargets.map(item => (
                      <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-blue-800">{item.code}</span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                              Level {item.jf_level}
                            </span>
                          </div>
                          <p className="break-words font-medium leading-relaxed text-slate-900">{item.can_do_text}</p>
                        </div>
                        {classroom?.can_manage && student ? (
                          <select
                            aria-label={'Status capaian ' + item.code}
                            disabled={saving}
                            className={fieldClass + ' w-full sm:!w-auto'}
                            value={item.status}
                            onChange={event => save(item.id, event.target.value)}
                          >
                            {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                          </select>
                        ) : trackedStudent ? (
                          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${statusClasses[item.status] || statusClasses.not_started}`}>
                            {statusLabels[item.status] || statusLabels.not_started}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            }) : (
              <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
                Belum ada target kompetensi untuk level {classroom.class.level || 'kelas ini'}. Periksa pengaturan level kelas atau data target kompetensi.
              </p>
            )}
          </>
        )}
      </div>
    </ModuleFrame>
  );
}
