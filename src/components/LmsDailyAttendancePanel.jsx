import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CheckCircle2, Clock3, LogIn, LogOut, RefreshCw, Users } from 'lucide-react';
import { buttonClass, fieldClass, secondaryButtonClass } from './ModuleFrame';
import { moduleApi } from '../utils/moduleApi';

const jakartaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const time = value => value ? new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(value.replace(' ', 'T') + '+07:00')) : '—';

export default function LmsDailyAttendancePanel() {
  const [date, setDate] = useState(jakartaToday);
  const [direction, setDirection] = useState('in');
  const [records, setRecords] = useState([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [manualToken, setManualToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [notice, setNotice] = useState(null);
  const scannerRef = useRef(null);
  const manualInputRef = useRef(null);
  const scanLock = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const data = await moduleApi(`lms_student_attendance?action=records&date=${encodeURIComponent(date)}`);
      setRecords(data.records || []);
      setTotalStudents(Number(data.total_students || 0));
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Rekap absensi gagal dimuat.' });
    }
  }, [date]);

  useEffect(() => { refresh(); }, [refresh]);

  const scanToken = useCallback(async token => {
    if (scanLock.current) return;
    if (date !== jakartaToday()) {
      setNotice({ type: 'error', text: 'Scan hanya mencatat absensi untuk hari ini. Pilih tanggal hari ini untuk melanjutkan.' });
      return;
    }
    scanLock.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const result = await moduleApi('lms_student_attendance', 'post', { action: 'scan', token: token.trim(), direction });
      const student = result.student || {};
      const stamp = direction === 'in' ? result.attendance?.check_in_at : result.attendance?.check_out_at;
      setNotice({ type: 'success', text: `${student.name || 'Siswa'} · ${direction === 'in' ? 'Masuk' : 'Pulang'} ${time(stamp)}` });
      setManualToken('');
      manualInputRef.current?.focus();
      await refresh();
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Barcode gagal diproses.' });
    } finally {
      setBusy(false);
      scanLock.current = false;
    }
  }, [date, direction, refresh]);

  useEffect(() => {
    if (!cameraOn) return undefined;
    let disposed = false;
    const scanner = new Html5Qrcode('lms-daily-attendance-reader');
    scannerRef.current = scanner;
    scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 250, height: 250 } }, async value => {
      if (disposed || scanLock.current) return;
      await scanner.stop().catch(() => {});
      if (!disposed) setCameraOn(false);
      await scanToken(value);
    }).catch(error => {
      if (!disposed) {
        setNotice({ type: 'error', text: `Kamera tidak dapat dibuka: ${error.message || error}` });
        setCameraOn(false);
      }
    });
    return () => {
      disposed = true;
      if (scannerRef.current?.isScanning) scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    };
  }, [cameraOn, scanToken]);

  const checkedIn = records.filter(row => row.check_in_at).length;
  const checkedOut = records.filter(row => row.check_out_at).length;
  const pending = Math.max(0, totalStudents - checkedIn);

  return (
    <section className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Siswa terdaftar', value: totalStudents, icon: Users, color: 'bg-blue-50 text-blue-700' },
          { label: 'Sudah masuk', value: checkedIn, icon: LogIn, color: 'bg-emerald-50 text-emerald-700' },
          { label: 'Sudah pulang', value: checkedOut, icon: LogOut, color: 'bg-indigo-50 text-indigo-700' },
          { label: 'Belum tercatat masuk', value: pending, icon: Clock3, color: 'bg-amber-50 text-amber-700' }
        ].map(card => {
          const Icon = card.icon;
          return <article key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3"><span className={`grid h-10 w-10 place-items-center rounded-xl ${card.color}`}><Icon className="h-5 w-5" /></span><div><p className="text-xs text-slate-500">{card.label}</p><p className="text-xl font-black text-slate-900">{card.value}</p></div></div>
          </article>;
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div><h2 className="text-base font-bold text-slate-900">Scan barcode kartu siswa</h2><p className="mt-1 text-sm text-slate-500">Pilih jenis scan, lalu arahkan barcode QR pada Kartu Siswa ke kamera atau gunakan scanner USB.</p></div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="min-w-40 flex-1 text-xs font-semibold text-slate-600">Tanggal absensi<input className={`${fieldClass} mt-1`} type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
            <label className="min-w-40 flex-1 text-xs font-semibold text-slate-600">Catat sebagai<select className={`${fieldClass} mt-1`} value={direction} onChange={event => setDirection(event.target.value)}><option value="in">Masuk</option><option value="out">Pulang</option></select></label>
          </div>
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={event => { event.preventDefault(); if (manualToken.trim()) scanToken(manualToken); }}>
            <input ref={manualInputRef} autoFocus className={fieldClass} value={manualToken} onChange={event => setManualToken(event.target.value)} placeholder="Scan barcode dengan scanner USB…" autoComplete="off" />
            <button className={buttonClass} type="submit" disabled={busy || !manualToken.trim()}>{busy ? 'Memproses…' : 'Catat'}</button>
          </form>
          <div className="flex flex-wrap gap-2">
            <button className={secondaryButtonClass} type="button" disabled={busy || cameraOn} onClick={() => setCameraOn(true)}><Camera className="h-4 w-4" /> Scan dengan kamera</button>
            <button className={secondaryButtonClass} type="button" disabled={busy} onClick={refresh}><RefreshCw className="h-4 w-4" /> Muat ulang</button>
          </div>
          {cameraOn && <div className="max-w-sm overflow-hidden rounded-xl bg-slate-950 p-3 text-white"><div id="lms-daily-attendance-reader" /><button type="button" className="mt-3 text-sm font-semibold text-white underline" onClick={() => setCameraOn(false)}>Tutup kamera</button></div>}
          {notice && <div role="status" className={`flex items-center gap-2 rounded-xl p-3 text-sm font-semibold ${notice.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>{notice.type === 'success' && <CheckCircle2 className="h-4 w-4" />}{notice.text}</div>}
          <p className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">Barcode yang sama dipakai untuk masuk dan pulang. Pilihan <strong>Catat sebagai</strong> di atas menentukan jenis pencatatannya. Scan berulang untuk waktu yang sama ditolak agar tidak membuat data ganda.</p>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <header className="border-b border-slate-100 p-5"><h2 className="text-base font-bold text-slate-900">Rekap harian</h2><p className="mt-1 text-sm text-slate-500">{new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'Asia/Jakarta' }).format(new Date(`${date}T12:00:00+07:00`))}</p></header>
          <div className="max-h-[540px] overflow-auto">
            {records.length ? <table className="w-full min-w-[550px] text-left text-sm"><thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Siswa</th><th className="p-3">Kelas</th><th className="p-3">Masuk</th><th className="p-3">Pulang</th></tr></thead><tbody className="divide-y divide-slate-100">{records.map(row => <tr key={row.id}><td className="p-3"><div className="font-semibold text-slate-800">{row.student_name || '—'}</div><div className="text-xs text-slate-500">{row.nis || '—'}</div></td><td className="p-3 text-xs text-slate-600">{row.class_name || '—'}</td><td className="p-3 font-semibold text-emerald-700">{time(row.check_in_at)}</td><td className="p-3 font-semibold text-indigo-700">{time(row.check_out_at)}</td></tr>)}</tbody></table> : <p className="p-8 text-center text-sm text-slate-500">Belum ada scan pada tanggal ini.</p>}
          </div>
        </section>
      </div>
    </section>
  );
}
