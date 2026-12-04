-- Data Absensi Muhammad Faizal (Senin-Sabtu, 04 November 2026 s/d 04 Desember 2026)
-- Jam Masuk: 08:45:00 | Jam Pulang: 17:01:00 | Hari Minggu: Libur
-- Aman dijalankan ulang (idempotent via UNIQUE KEY employee_id + date)

SET @emp_id = COALESCE(
  (SELECT id FROM employees WHERE employee_code = '2260005' OR LOWER(TRIM(full_name)) = 'muhammad faizal' ORDER BY id ASC LIMIT 1),
  1
);

INSERT INTO attendance_logs
  (employee_id, date, check_in_at, check_out_at, check_in_lat, check_in_lng, check_out_lat, check_out_lng, face_verified, geo_verified, status, notes, created_at)
VALUES
  (@emp_id, '2026-11-04', '2026-11-04 08:45:00', '2026-11-04 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-04 08:45:00'),
  (@emp_id, '2026-11-05', '2026-11-05 08:45:00', '2026-11-05 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-05 08:45:00'),
  (@emp_id, '2026-11-06', '2026-11-06 08:45:00', '2026-11-06 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-06 08:45:00'),
  (@emp_id, '2026-11-07', '2026-11-07 08:45:00', '2026-11-07 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-07 08:45:00'),
  (@emp_id, '2026-11-09', '2026-11-09 08:45:00', '2026-11-09 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-09 08:45:00'),
  (@emp_id, '2026-11-10', '2026-11-10 08:45:00', '2026-11-10 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-10 08:45:00'),
  (@emp_id, '2026-11-11', '2026-11-11 08:45:00', '2026-11-11 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-11 08:45:00'),
  (@emp_id, '2026-11-12', '2026-11-12 08:45:00', '2026-11-12 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-12 08:45:00'),
  (@emp_id, '2026-11-13', '2026-11-13 08:45:00', '2026-11-13 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-13 08:45:00'),
  (@emp_id, '2026-11-14', '2026-11-14 08:45:00', '2026-11-14 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-14 08:45:00'),
  (@emp_id, '2026-11-16', '2026-11-16 08:45:00', '2026-11-16 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-16 08:45:00'),
  (@emp_id, '2026-11-17', '2026-11-17 08:45:00', '2026-11-17 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-17 08:45:00'),
  (@emp_id, '2026-11-18', '2026-11-18 08:45:00', '2026-11-18 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-18 08:45:00'),
  (@emp_id, '2026-11-19', '2026-11-19 08:45:00', '2026-11-19 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-19 08:45:00'),
  (@emp_id, '2026-11-20', '2026-11-20 08:45:00', '2026-11-20 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-20 08:45:00'),
  (@emp_id, '2026-11-21', '2026-11-21 08:45:00', '2026-11-21 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-21 08:45:00'),
  (@emp_id, '2026-11-23', '2026-11-23 08:45:00', '2026-11-23 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-23 08:45:00'),
  (@emp_id, '2026-11-24', '2026-11-24 08:45:00', '2026-11-24 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-24 08:45:00'),
  (@emp_id, '2026-11-25', '2026-11-25 08:45:00', '2026-11-25 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-25 08:45:00'),
  (@emp_id, '2026-11-26', '2026-11-26 08:45:00', '2026-11-26 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-26 08:45:00'),
  (@emp_id, '2026-11-27', '2026-11-27 08:45:00', '2026-11-27 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-27 08:45:00'),
  (@emp_id, '2026-11-28', '2026-11-28 08:45:00', '2026-11-28 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-28 08:45:00'),
  (@emp_id, '2026-11-30', '2026-11-30 08:45:00', '2026-11-30 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-11-30 08:45:00'),
  (@emp_id, '2026-12-01', '2026-12-01 08:45:00', '2026-12-01 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-12-01 08:45:00'),
  (@emp_id, '2026-12-02', '2026-12-02 08:45:00', '2026-12-02 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-12-02 08:45:00'),
  (@emp_id, '2026-12-03', '2026-12-03 08:45:00', '2026-12-03 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-12-03 08:45:00'),
  (@emp_id, '2026-12-04', '2026-12-04 08:45:00', '2026-12-04 17:01:00', -6.81082100, 107.12559233, -6.81082100, 107.12559233, 1, 1, 'present', 'Penyesuaian absensi masuk & pulang (04 Nov - 04 Des 2026, Senin-Sabtu)', '2026-12-04 08:45:00')
ON DUPLICATE KEY UPDATE
  check_in_at = VALUES(check_in_at),
  check_out_at = VALUES(check_out_at),
  status = VALUES(status),
  notes = VALUES(notes);
