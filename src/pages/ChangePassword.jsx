import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound, Loader2 } from "lucide-react";
import axios from "axios";
import Swal from "sweetalert2";

export default function ChangePassword() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [saving, setSaving] = useState(false);
  const change = (event) => setForm((value) => ({ ...value, [event.target.name]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await axios.post("/api/account_password.php", form);
      if (data.status !== "success") throw new Error(data.message || "Sandi tidak dapat diperbarui.");
      await Swal.fire({ icon: "success", title: "Sandi diperbarui", text: "Sekarang Anda dapat menggunakan LMS.", confirmButtonText: "Lanjutkan" });
      navigate("/home", { replace: true });
    } catch (error) {
      Swal.fire({ icon: "error", title: "Gagal mengganti sandi", text: error.response?.data?.message || error.message || "Periksa koneksi dan coba lagi." });
    } finally {
      setSaving(false);
    }
  };

  return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
    <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><KeyRound /></div>
      <div><h1 className="text-2xl font-black text-slate-900">Buat sandi baru</h1><p className="mt-2 text-sm leading-6 text-slate-600">Untuk keamanan akun, ganti sandi sementara sebelum melanjutkan.</p></div>
      <label className="block text-sm font-semibold text-slate-700">Sandi saat ini<input required autoComplete="current-password" name="current_password" type="password" value={form.current_password} onChange={change} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" /></label>
      <label className="block text-sm font-semibold text-slate-700">Sandi baru<input required minLength={12} autoComplete="new-password" name="new_password" type="password" value={form.new_password} onChange={change} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" /><span className="mt-1 block text-xs font-normal text-slate-500">Minimal 12 karakter, terdiri dari huruf dan angka.</span></label>
      <label className="block text-sm font-semibold text-slate-700">Ulangi sandi baru<input required minLength={12} autoComplete="new-password" name="confirm_password" type="password" value={form.confirm_password} onChange={change} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" /></label>
      <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-60">{saving && <Loader2 className="h-4 w-4 animate-spin" />}{saving ? "Menyimpan..." : "Simpan sandi baru"}</button>
    </form>
  </main>;
}
