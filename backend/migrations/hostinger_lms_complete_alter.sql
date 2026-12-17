-- Hostinger phpMyAdmin COMPLETE LMS Sync (Tables + Missing Columns + Collations)
-- Generated: 2026-12-17 16:18:12

SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `must_change_password` TINYINT(1) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS `lms_activities` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `lesson_id` int(10) unsigned NOT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 1,
  `activity_type` enum('materi','listening','reading','writing','speaking','tugas','quiz','ukom','kotoba','kaiwa_ai') NOT NULL,
  `title` varchar(200) NOT NULL,
  `description` text DEFAULT NULL,
  `content_url` varchar(255) DEFAULT NULL,
  `content_body` longtext DEFAULT NULL,
  `config_json` longtext DEFAULT NULL,
  `is_mandatory` tinyint(1) DEFAULT 1,
  `passing_score` decimal(5,2) DEFAULT 70.00,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_lesson` (`lesson_id`),
  KEY `idx_type` (`activity_type`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_activities`
  ADD COLUMN IF NOT EXISTS `lesson_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `sort_order` int(11) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `activity_type` enum('materi','listening','reading','writing','speaking','tugas','quiz','ukom','kotoba','kaiwa_ai') NOT NULL ,
  ADD COLUMN IF NOT EXISTS `title` varchar(200) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `description` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `content_url` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `content_body` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `config_json` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `is_mandatory` tinyint(1) NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `passing_score` decimal(5,2) NULL DEFAULT '70.00',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_activity_completions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `activity_id` int(10) unsigned NOT NULL,
  `status` enum('not_attempted','in_progress','completed','passed','failed') DEFAULT 'completed',
  `score` decimal(5,2) DEFAULT NULL,
  `completed_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_act` (`user_id`,`activity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_activity_completions`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `activity_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `status` enum('not_attempted','in_progress','completed','passed','failed') NULL DEFAULT 'completed',
  ADD COLUMN IF NOT EXISTS `score` decimal(5,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `completed_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_agenda_pendidikan` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cabang` varchar(100) NOT NULL,
  `batch` varchar(150) NOT NULL,
  `program` varchar(150) DEFAULT 'Program Intensif',
  `tahun` int(11) DEFAULT 2026,
  `kapasitas_p` int(11) DEFAULT 0,
  `kapasitas_l` int(11) DEFAULT 0,
  `kapasitas_total` int(11) DEFAULT 0,
  `kuota_p` int(11) DEFAULT 0,
  `kuota_l` int(11) DEFAULT 0,
  `kuota_total` int(11) DEFAULT 0,
  `kuota_keterangan` varchar(255) DEFAULT '',
  `est_pra_pendidikan` date DEFAULT NULL,
  `est_kedatangan_asrama` date DEFAULT NULL,
  `est_mulai_offline` date DEFAULT NULL,
  `act_pra_pendidikan` date DEFAULT NULL,
  `act_kedatangan_asrama` date DEFAULT NULL,
  `act_mulai_offline` date DEFAULT NULL,
  `status` varchar(50) DEFAULT 'Aktif',
  `notes` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_agenda_pendidikan`
  ADD COLUMN IF NOT EXISTS `cabang` varchar(100) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `batch` varchar(150) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `program` varchar(150) NULL DEFAULT 'Program Intensif',
  ADD COLUMN IF NOT EXISTS `tahun` int(11) NULL DEFAULT '2026',
  ADD COLUMN IF NOT EXISTS `kapasitas_p` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `kapasitas_l` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `kapasitas_total` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `kuota_p` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `kuota_l` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `kuota_total` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `kuota_keterangan` varchar(255) NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `est_pra_pendidikan` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `est_kedatangan_asrama` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `est_mulai_offline` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `act_pra_pendidikan` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `act_kedatangan_asrama` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `act_mulai_offline` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` varchar(50) NULL DEFAULT 'Aktif',
  ADD COLUMN IF NOT EXISTS `notes` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_announcements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `content` text NOT NULL,
  `type` varchar(50) DEFAULT 'info',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `image_path` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_announcements`
  ADD COLUMN IF NOT EXISTS `title` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `content` text NOT NULL ,
  ADD COLUMN IF NOT EXISTS `type` varchar(50) NULL DEFAULT 'info',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `image_path` varchar(255) NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_attendance` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `meeting_id` int(11) NOT NULL,
  `siswa_id` int(11) NOT NULL,
  `status` varchar(50) DEFAULT 'hadir',
  `attended_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `check_in` datetime DEFAULT NULL,
  `check_out` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_attendance` (`meeting_id`,`siswa_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_attendance`
  ADD COLUMN IF NOT EXISTS `meeting_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `siswa_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `status` varchar(50) NULL DEFAULT 'hadir',
  ADD COLUMN IF NOT EXISTS `attended_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `check_in` datetime NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `check_out` datetime NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_attendance_sessions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `meeting_id` int(11) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `issued_by` int(10) unsigned NOT NULL,
  `issued_at` datetime NOT NULL DEFAULT current_timestamp(),
  `expires_at` datetime NOT NULL,
  `revoked` tinyint(4) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `issued_by` (`issued_by`),
  KEY `meeting_id` (`meeting_id`,`expires_at`),
  CONSTRAINT `lms_attendance_sessions_ibfk_1` FOREIGN KEY (`meeting_id`) REFERENCES `lms_meetings` (`id`),
  CONSTRAINT `lms_attendance_sessions_ibfk_2` FOREIGN KEY (`issued_by`) REFERENCES `users` (`id`),
  CONSTRAINT `CONSTRAINT_1` CHECK (`revoked` in (0,1)),
  CONSTRAINT `CONSTRAINT_2` CHECK (`expires_at` > `issued_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_attendance_sessions`
  ADD COLUMN IF NOT EXISTS `meeting_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `token_hash` char(64) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `issued_by` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `issued_at` datetime NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `expires_at` datetime NOT NULL ,
  ADD COLUMN IF NOT EXISTS `revoked` tinyint(4) NOT NULL DEFAULT '0';

CREATE TABLE IF NOT EXISTS `lms_audit_logs` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_name` varchar(100) DEFAULT 'Admin LMS',
  `action` varchar(255) NOT NULL,
  `details` text DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_audit_logs`
  ADD COLUMN IF NOT EXISTS `user_name` varchar(100) NULL DEFAULT 'Admin LMS',
  ADD COLUMN IF NOT EXISTS `action` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `details` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `ip_address` varchar(45) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_batches` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `program_id` int(10) unsigned NOT NULL,
  `batch_code` varchar(50) NOT NULL,
  `batch_name` varchar(100) NOT NULL,
  `start_date` date DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  `status` enum('planning','active','completed') DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `batch_code` (`batch_code`),
  KEY `idx_program` (`program_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_batches`
  ADD COLUMN IF NOT EXISTS `program_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `batch_code` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `batch_name` varchar(100) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `start_date` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `end_date` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` enum('planning','active','completed') NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_class_enrollments` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `class_id` int(10) unsigned NOT NULL,
  `student_id` int(11) NOT NULL,
  `joined_on` date NOT NULL,
  `left_on` date DEFAULT NULL,
  `status` enum('active','completed','withdrawn') NOT NULL DEFAULT 'active',
  `enrolled_by` int(10) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `class_id` (`class_id`,`student_id`),
  KEY `student_id` (`student_id`),
  KEY `enrolled_by` (`enrolled_by`),
  CONSTRAINT `lms_class_enrollments_ibfk_1` FOREIGN KEY (`class_id`) REFERENCES `lms_classes` (`id`),
  CONSTRAINT `lms_class_enrollments_ibfk_2` FOREIGN KEY (`student_id`) REFERENCES `peserta_intensif` (`id`),
  CONSTRAINT `lms_class_enrollments_ibfk_3` FOREIGN KEY (`enrolled_by`) REFERENCES `users` (`id`),
  CONSTRAINT `CONSTRAINT_1` CHECK (`left_on` is null or `left_on` >= `joined_on`)
) ENGINE=InnoDB AUTO_INCREMENT=33 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_class_enrollments`
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `student_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `joined_on` date NOT NULL ,
  ADD COLUMN IF NOT EXISTS `left_on` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` enum('active','completed','withdrawn') NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS `enrolled_by` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_classes` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(150) NOT NULL,
  `program_id` int(10) unsigned DEFAULT NULL,
  `batch_id` int(10) unsigned DEFAULT NULL,
  `course_id` int(10) unsigned DEFAULT NULL,
  `program_code` varchar(100) NOT NULL,
  `batch` varchar(100) NOT NULL,
  `level` varchar(50) DEFAULT NULL,
  `schedule_days` varchar(100) DEFAULT 'Senin & Rabu',
  `schedule_time` varchar(100) DEFAULT '08:00 - 09:30',
  `total_meetings` int(11) DEFAULT 32,
  `completed_meetings` int(11) DEFAULT 0,
  `timezone` varchar(64) NOT NULL DEFAULT 'Asia/Jakarta',
  `status` enum('draft','active','closed') NOT NULL DEFAULT 'draft',
  `created_by` int(10) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `created_by` (`created_by`),
  CONSTRAINT `lms_classes_ibfk_1` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=23 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_classes`
  ADD COLUMN IF NOT EXISTS `code` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `name` varchar(150) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `program_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `batch_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `course_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `program_code` varchar(100) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `batch` varchar(100) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `level` varchar(50) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `schedule_days` varchar(100) NULL DEFAULT 'Senin & Rabu',
  ADD COLUMN IF NOT EXISTS `schedule_time` varchar(100) NULL DEFAULT '08:00 - 09:30',
  ADD COLUMN IF NOT EXISTS `total_meetings` int(11) NULL DEFAULT '32',
  ADD COLUMN IF NOT EXISTS `completed_meetings` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `timezone` varchar(64) NOT NULL DEFAULT 'Asia/Jakarta',
  ADD COLUMN IF NOT EXISTS `status` enum('draft','active','closed') NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS `created_by` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_competencies` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `jf_level` enum('A1','A2','B1','B2','C1','C2') DEFAULT 'A1',
  `jlpt_level` enum('N5','N4','N3','N2','N1') DEFAULT 'N5',
  `can_do_text` text NOT NULL,
  `category` varchar(50) DEFAULT 'Interpersonal',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_competencies`
  ADD COLUMN IF NOT EXISTS `code` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `jf_level` enum('A1','A2','B1','B2','C1','C2') NULL DEFAULT 'A1',
  ADD COLUMN IF NOT EXISTS `jlpt_level` enum('N5','N4','N3','N2','N1') NULL DEFAULT 'N5',
  ADD COLUMN IF NOT EXISTS `can_do_text` text NOT NULL ,
  ADD COLUMN IF NOT EXISTS `category` varchar(50) NULL DEFAULT 'Interpersonal',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_course_completions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `course_id` int(10) unsigned NOT NULL,
  `progress_percent` decimal(5,2) DEFAULT 0.00,
  `final_grade` decimal(5,2) DEFAULT NULL,
  `is_certified` tinyint(1) DEFAULT 0,
  `certificate_code` varchar(100) DEFAULT NULL,
  `completed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_course` (`user_id`,`course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_course_completions`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `course_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `progress_percent` decimal(5,2) NULL DEFAULT '0.00',
  ADD COLUMN IF NOT EXISTS `final_grade` decimal(5,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `is_certified` tinyint(1) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `certificate_code` varchar(100) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `completed_at` timestamp NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_courses` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `program_id` int(10) unsigned DEFAULT NULL,
  `course_code` varchar(50) NOT NULL,
  `title` varchar(200) NOT NULL,
  `jf_standard_level` enum('A1','A2','B1','B2','C1','C2') DEFAULT 'A1',
  `jlpt_level` enum('N5','N4','N3','N2','N1') DEFAULT 'N5',
  `description` text DEFAULT NULL,
  `thumbnail` varchar(255) DEFAULT NULL,
  `total_hours` int(11) DEFAULT 120,
  `status` enum('draft','published','archived') DEFAULT 'published',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `course_code` (`course_code`),
  KEY `idx_program` (`program_id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_courses`
  ADD COLUMN IF NOT EXISTS `program_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `course_code` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `title` varchar(200) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `jf_standard_level` enum('A1','A2','B1','B2','C1','C2') NULL DEFAULT 'A1',
  ADD COLUMN IF NOT EXISTS `jlpt_level` enum('N5','N4','N3','N2','N1') NULL DEFAULT 'N5',
  ADD COLUMN IF NOT EXISTS `description` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `thumbnail` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `total_hours` int(11) NULL DEFAULT '120',
  ADD COLUMN IF NOT EXISTS `status` enum('draft','published','archived') NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_discussion_replies` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `topic_id` bigint(20) unsigned NOT NULL,
  `author_user_id` int(10) unsigned NOT NULL,
  `content` text NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_lms_discussion_reply_topic` (`topic_id`,`created_at`),
  KEY `idx_lms_discussion_reply_author` (`author_user_id`,`created_at`),
  CONSTRAINT `fk_lms_discussion_reply_author` FOREIGN KEY (`author_user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_lms_discussion_reply_topic` FOREIGN KEY (`topic_id`) REFERENCES `lms_discussion_topics` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_discussion_replies`
  ADD COLUMN IF NOT EXISTS `topic_id` bigint(20) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `author_user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `content` text NOT NULL ,
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_discussion_topics` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `class_id` int(10) unsigned NOT NULL,
  `author_user_id` int(10) unsigned NOT NULL,
  `title` varchar(255) NOT NULL,
  `content` text NOT NULL,
  `status` enum('open','closed') NOT NULL DEFAULT 'open',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_lms_discussion_class` (`class_id`,`status`,`updated_at`),
  KEY `idx_lms_discussion_author` (`author_user_id`,`created_at`),
  CONSTRAINT `fk_lms_discussion_author` FOREIGN KEY (`author_user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_lms_discussion_class` FOREIGN KEY (`class_id`) REFERENCES `lms_classes` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_discussion_topics`
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `author_user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `title` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `content` text NOT NULL ,
  ADD COLUMN IF NOT EXISTS `status` enum('open','closed') NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_enrollments` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `class_id` int(10) unsigned DEFAULT NULL,
  `course_id` int(10) unsigned DEFAULT NULL,
  `status` enum('active','completed','dropped','suspended') DEFAULT 'active',
  `progress_percent` decimal(5,2) DEFAULT 0.00,
  `enrolled_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `completed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`),
  KEY `idx_class` (`class_id`),
  KEY `idx_course` (`course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_enrollments`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `course_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` enum('active','completed','dropped','suspended') NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS `progress_percent` decimal(5,2) NULL DEFAULT '0.00',
  ADD COLUMN IF NOT EXISTS `enrolled_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `completed_at` timestamp NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_grade_publications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `class_id` int(10) unsigned NOT NULL,
  `submission_id` int(11) DEFAULT NULL,
  `grade_record_id` int(11) DEFAULT NULL,
  `published_by` int(10) unsigned DEFAULT NULL,
  `published_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `submission_id` (`submission_id`),
  UNIQUE KEY `grade_record_id` (`grade_record_id`),
  KEY `class_id` (`class_id`),
  KEY `published_by` (`published_by`),
  CONSTRAINT `lms_grade_publications_ibfk_1` FOREIGN KEY (`class_id`) REFERENCES `lms_classes` (`id`),
  CONSTRAINT `lms_grade_publications_ibfk_2` FOREIGN KEY (`submission_id`) REFERENCES `lms_submissions` (`id`),
  CONSTRAINT `lms_grade_publications_ibfk_3` FOREIGN KEY (`grade_record_id`) REFERENCES `lms_grades` (`id`),
  CONSTRAINT `lms_grade_publications_ibfk_4` FOREIGN KEY (`published_by`) REFERENCES `users` (`id`),
  CONSTRAINT `CONSTRAINT_1` CHECK ((`submission_id` is not null) + (`grade_record_id` is not null) = 1),
  CONSTRAINT `CONSTRAINT_2` CHECK (`published_by` is null and `published_at` is null or `published_by` is not null and `published_at` is not null)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_grade_publications`
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `submission_id` int(11) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `grade_record_id` int(11) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `published_by` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `published_at` datetime NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_gradebook_grades` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `item_id` int(10) unsigned NOT NULL,
  `score` decimal(5,2) DEFAULT 0.00,
  `feedback` text DEFAULT NULL,
  `graded_by` int(10) unsigned DEFAULT NULL,
  `graded_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_item` (`user_id`,`item_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_gradebook_grades`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `item_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `score` decimal(5,2) NULL DEFAULT '0.00',
  ADD COLUMN IF NOT EXISTS `feedback` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `graded_by` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `graded_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_gradebook_items` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `course_id` int(10) unsigned NOT NULL,
  `item_name` varchar(150) NOT NULL,
  `item_type` enum('tugas','quiz','ukom','kaiwa','kehadiran') NOT NULL,
  `max_score` decimal(5,2) DEFAULT 100.00,
  `weight_percent` decimal(5,2) DEFAULT 20.00,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_course` (`course_id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_gradebook_items`
  ADD COLUMN IF NOT EXISTS `course_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `item_name` varchar(150) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `item_type` enum('tugas','quiz','ukom','kaiwa','kehadiran') NOT NULL ,
  ADD COLUMN IF NOT EXISTS `max_score` decimal(5,2) NULL DEFAULT '100.00',
  ADD COLUMN IF NOT EXISTS `weight_percent` decimal(5,2) NULL DEFAULT '20.00',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_grades` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `siswa_id` int(11) NOT NULL,
  `quiz` int(11) DEFAULT 0,
  `latihan1` int(11) DEFAULT 0,
  `latihan2` int(11) DEFAULT 0,
  `kaiwa` int(11) DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_siswa` (`siswa_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_grades`
  ADD COLUMN IF NOT EXISTS `siswa_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `quiz` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `latihan1` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `latihan2` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `kaiwa` int(11) NULL DEFAULT '0';

CREATE TABLE IF NOT EXISTS `lms_kaiwa_scenarios` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `scenario_key` varchar(50) NOT NULL,
  `title` varchar(150) NOT NULL,
  `japanese_title` varchar(150) NOT NULL,
  `level` varchar(20) DEFAULT 'N5',
  `category` varchar(50) NOT NULL,
  `system_prompt` text NOT NULL,
  `initial_greeting` text NOT NULL,
  `suggested_replies` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`suggested_replies`)),
  `target_can_do` text DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `scenario_key` (`scenario_key`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_kaiwa_scenarios`
  ADD COLUMN IF NOT EXISTS `scenario_key` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `title` varchar(150) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `japanese_title` varchar(150) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `level` varchar(20) NULL DEFAULT 'N5',
  ADD COLUMN IF NOT EXISTS `category` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `system_prompt` text NOT NULL ,
  ADD COLUMN IF NOT EXISTS `initial_greeting` text NOT NULL ,
  ADD COLUMN IF NOT EXISTS `suggested_replies` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `target_can_do` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `is_active` tinyint(1) NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_kaiwa_sessions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `activity_id` int(10) unsigned DEFAULT NULL,
  `lesson_id` int(10) unsigned DEFAULT NULL,
  `course_id` int(10) unsigned DEFAULT NULL,
  `scenario_id` int(10) unsigned NOT NULL,
  `mode` enum('voice','text') DEFAULT 'voice',
  `conversation_transcript` longtext DEFAULT NULL,
  `score_grammar` decimal(3,1) DEFAULT 0.0,
  `score_vocabulary` decimal(3,1) DEFAULT 0.0,
  `score_fluency` decimal(3,1) DEFAULT 0.0,
  `score_naturalness` decimal(3,1) DEFAULT 0.0,
  `score_overall` decimal(3,1) DEFAULT 0.0,
  `ai_feedback_summary` text DEFAULT NULL,
  `ai_feedback_corrections` longtext DEFAULT NULL,
  `status` enum('in_progress','completed','evaluated') DEFAULT 'completed',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`),
  KEY `idx_activity` (`activity_id`),
  KEY `idx_scenario` (`scenario_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_kaiwa_sessions`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `activity_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `lesson_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `course_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `scenario_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `mode` enum('voice','text') NULL DEFAULT 'voice',
  ADD COLUMN IF NOT EXISTS `conversation_transcript` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `score_grammar` decimal(3,1) NULL DEFAULT '0.0',
  ADD COLUMN IF NOT EXISTS `score_vocabulary` decimal(3,1) NULL DEFAULT '0.0',
  ADD COLUMN IF NOT EXISTS `score_fluency` decimal(3,1) NULL DEFAULT '0.0',
  ADD COLUMN IF NOT EXISTS `score_naturalness` decimal(3,1) NULL DEFAULT '0.0',
  ADD COLUMN IF NOT EXISTS `score_overall` decimal(3,1) NULL DEFAULT '0.0',
  ADD COLUMN IF NOT EXISTS `ai_feedback_summary` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `ai_feedback_corrections` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` enum('in_progress','completed','evaluated') NULL DEFAULT 'completed',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_kotoba_progress` (
  `user_id` int(10) unsigned NOT NULL,
  `favorites` longtext NOT NULL,
  `mastered` longtext NOT NULL,
  PRIMARY KEY (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_kotoba_progress`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `favorites` longtext NOT NULL ,
  ADD COLUMN IF NOT EXISTS `mastered` longtext NOT NULL ;

CREATE TABLE IF NOT EXISTS `lms_lessons` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `module_id` int(10) unsigned NOT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 1,
  `lesson_code` varchar(50) NOT NULL,
  `title` varchar(200) NOT NULL,
  `can_do_statement` text NOT NULL,
  `grammar_points` text DEFAULT NULL,
  `vocabulary_target` text DEFAULT NULL,
  `estimated_minutes` int(11) DEFAULT 45,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_module` (`module_id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_lessons`
  ADD COLUMN IF NOT EXISTS `module_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `sort_order` int(11) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `lesson_code` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `title` varchar(200) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `can_do_statement` text NOT NULL ,
  ADD COLUMN IF NOT EXISTS `grammar_points` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `vocabulary_target` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `estimated_minutes` int(11) NULL DEFAULT '45',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_material_progress` (
  `material_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned NOT NULL,
  `completed_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`material_id`,`user_id`),
  KEY `idx_material_progress_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_material_progress`
  ADD COLUMN IF NOT EXISTS `material_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `completed_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_materials` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `class_id` int(10) unsigned DEFAULT NULL,
  `sensei_id` int(10) unsigned DEFAULT NULL,
  `meeting_id` int(11) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `chapter_bab` varchar(100) DEFAULT NULL,
  `level` varchar(20) DEFAULT 'N5',
  `file_name` varchar(255) DEFAULT NULL,
  `file_path` varchar(500) DEFAULT NULL,
  `file_type` varchar(50) DEFAULT 'pdf',
  `file_size` varchar(50) DEFAULT NULL,
  `page_count` int(11) DEFAULT 1,
  `extracted_vocab` longtext DEFAULT NULL,
  `extracted_grammar` longtext DEFAULT NULL,
  `extracted_kanji` longtext DEFAULT NULL,
  `extracted_reading` longtext DEFAULT NULL,
  `can_do_statement` text DEFAULT NULL,
  `learning_objectives` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `module_id` int(10) unsigned DEFAULT NULL,
  `lesson_id` int(10) unsigned DEFAULT NULL,
  `source_url` varchar(1000) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `is_visible` tinyint(1) NOT NULL DEFAULT 1,
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_mat_class` (`class_id`),
  KEY `idx_mat_sensei` (`sensei_id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_materials`
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `sensei_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `meeting_id` int(11) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `title` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `chapter_bab` varchar(100) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `level` varchar(20) NULL DEFAULT 'N5',
  ADD COLUMN IF NOT EXISTS `file_name` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `file_path` varchar(500) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `file_type` varchar(50) NULL DEFAULT 'pdf',
  ADD COLUMN IF NOT EXISTS `file_size` varchar(50) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `page_count` int(11) NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `extracted_vocab` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `extracted_grammar` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `extracted_kanji` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `extracted_reading` longtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `can_do_statement` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `learning_objectives` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `module_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `lesson_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `source_url` varchar(1000) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `description` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `is_visible` tinyint(1) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `deleted_at` datetime NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_meeting_assignments` (
  `meeting_id` int(11) NOT NULL,
  `assignment_id` int(10) unsigned NOT NULL,
  `linked_by` int(10) unsigned NOT NULL,
  `linked_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`meeting_id`),
  KEY `assignment_id` (`assignment_id`),
  KEY `linked_by` (`linked_by`),
  CONSTRAINT `lms_meeting_assignments_ibfk_1` FOREIGN KEY (`meeting_id`) REFERENCES `lms_meetings` (`id`),
  CONSTRAINT `lms_meeting_assignments_ibfk_2` FOREIGN KEY (`assignment_id`) REFERENCES `lms_teaching_assignments` (`id`),
  CONSTRAINT `lms_meeting_assignments_ibfk_3` FOREIGN KEY (`linked_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_meeting_assignments`
  ADD COLUMN IF NOT EXISTS `meeting_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `assignment_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `linked_by` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `linked_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_meetings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `meeting_date` date NOT NULL,
  `start_time` time DEFAULT NULL,
  `end_time` time DEFAULT NULL,
  `sensei_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `type` varchar(50) DEFAULT 'Masuk',
  `duration_hours` decimal(4,1) DEFAULT NULL,
  `material_file` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_meetings`
  ADD COLUMN IF NOT EXISTS `title` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `description` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `meeting_date` date NOT NULL ,
  ADD COLUMN IF NOT EXISTS `start_time` time NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `end_time` time NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `sensei_id` int(11) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `type` varchar(50) NULL DEFAULT 'Masuk',
  ADD COLUMN IF NOT EXISTS `duration_hours` decimal(4,1) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `material_file` varchar(255) NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_modules` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `course_id` int(10) unsigned NOT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 1,
  `module_code` varchar(50) NOT NULL,
  `title` varchar(200) NOT NULL,
  `description` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_course` (`course_id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_modules`
  ADD COLUMN IF NOT EXISTS `course_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `sort_order` int(11) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `module_code` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `title` varchar(200) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `description` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_notifications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `recipient_user_id` int(10) unsigned NOT NULL,
  `event_key` varchar(160) NOT NULL,
  `category` varchar(40) NOT NULL,
  `title` varchar(255) NOT NULL,
  `message` varchar(1000) NOT NULL,
  `target_url` varchar(500) NOT NULL,
  `related_type` varchar(40) DEFAULT NULL,
  `related_id` bigint(20) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `read_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lms_notification_recipient_event` (`recipient_user_id`,`event_key`),
  KEY `idx_lms_notification_unread` (`recipient_user_id`,`read_at`,`created_at`),
  CONSTRAINT `fk_lms_notification_user` FOREIGN KEY (`recipient_user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=24 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_notifications`
  ADD COLUMN IF NOT EXISTS `recipient_user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `event_key` varchar(160) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `category` varchar(40) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `title` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `message` varchar(1000) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `target_url` varchar(500) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `related_type` varchar(40) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `related_id` bigint(20) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `read_at` datetime NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_programs` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(150) NOT NULL,
  `target_level` varchar(50) DEFAULT 'N5-N4',
  `description` text DEFAULT NULL,
  `status` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_programs`
  ADD COLUMN IF NOT EXISTS `code` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `name` varchar(150) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `target_level` varchar(50) NULL DEFAULT 'N5-N4',
  ADD COLUMN IF NOT EXISTS `description` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` enum('active','inactive') NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_quiz_answers` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `attempt_id` int(10) unsigned NOT NULL,
  `question_id` int(10) unsigned NOT NULL,
  `selected_key` varchar(5) DEFAULT NULL,
  `correct_key` varchar(5) NOT NULL,
  `is_correct` tinyint(1) NOT NULL DEFAULT 0,
  `response_time_seconds` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_qans_attempt` (`attempt_id`),
  KEY `idx_qans_q` (`question_id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_quiz_answers`
  ADD COLUMN IF NOT EXISTS `attempt_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `question_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `selected_key` varchar(5) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `correct_key` varchar(5) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `is_correct` tinyint(1) NOT NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `response_time_seconds` int(11) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_quiz_attempts` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `quiz_id` int(10) unsigned NOT NULL,
  `student_id` int(11) NOT NULL,
  `student_name` varchar(150) DEFAULT NULL,
  `total_score` decimal(5,2) NOT NULL DEFAULT 0.00,
  `score_vocab` decimal(5,2) DEFAULT NULL,
  `score_grammar` decimal(5,2) DEFAULT NULL,
  `score_kanji` decimal(5,2) DEFAULT NULL,
  `score_reading` decimal(5,2) DEFAULT NULL,
  `score_listening` decimal(5,2) DEFAULT NULL,
  `score_situational` decimal(5,2) DEFAULT NULL,
  `time_spent_seconds` int(11) NOT NULL DEFAULT 0,
  `status` enum('in_progress','submitted','graded') NOT NULL DEFAULT 'graded',
  `feedback` text DEFAULT NULL,
  `weakness_detected` text DEFAULT NULL,
  `remedial_quiz_id` int(10) unsigned DEFAULT NULL,
  `kaiwa_recommendation` varchar(255) DEFAULT NULL,
  `started_at` datetime NOT NULL DEFAULT current_timestamp(),
  `submitted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_qa_quiz` (`quiz_id`),
  KEY `idx_qa_student` (`student_id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_quiz_attempts`
  ADD COLUMN IF NOT EXISTS `quiz_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `student_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `student_name` varchar(150) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `total_score` decimal(5,2) NOT NULL DEFAULT '0.00',
  ADD COLUMN IF NOT EXISTS `score_vocab` decimal(5,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `score_grammar` decimal(5,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `score_kanji` decimal(5,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `score_reading` decimal(5,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `score_listening` decimal(5,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `score_situational` decimal(5,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `time_spent_seconds` int(11) NOT NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `status` enum('in_progress','submitted','graded') NOT NULL DEFAULT 'graded',
  ADD COLUMN IF NOT EXISTS `feedback` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `weakness_detected` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `remedial_quiz_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `kaiwa_recommendation` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `started_at` datetime NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `submitted_at` datetime NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_quiz_generation_jobs` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `material_id` int(10) unsigned DEFAULT NULL,
  `class_id` int(10) unsigned DEFAULT NULL,
  `sensei_id` int(10) unsigned DEFAULT NULL,
  `config_json` longtext NOT NULL,
  `status` enum('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
  `progress_step` varchar(100) DEFAULT 'Waiting...',
  `progress_percent` int(11) DEFAULT 0,
  `result_quiz_id` int(10) unsigned DEFAULT NULL,
  `error_message` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_quiz_generation_jobs`
  ADD COLUMN IF NOT EXISTS `material_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `sensei_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `config_json` longtext NOT NULL ,
  ADD COLUMN IF NOT EXISTS `status` enum('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS `progress_step` varchar(100) NULL DEFAULT 'Waiting...',
  ADD COLUMN IF NOT EXISTS `progress_percent` int(11) NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS `result_quiz_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `error_message` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_quiz_questions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `quiz_id` int(10) unsigned NOT NULL,
  `material_id` int(10) unsigned DEFAULT NULL,
  `category` enum('Vocabulary','Grammar','Kanji','Reading','Listening','Situasional') NOT NULL DEFAULT 'Vocabulary',
  `category_label` varchar(100) DEFAULT '? Vocabulary',
  `difficulty` enum('easy','medium','hard') NOT NULL DEFAULT 'medium',
  `passage` text DEFAULT NULL,
  `question` text NOT NULL,
  `word_jp` varchar(255) DEFAULT NULL,
  `furigana` varchar(255) DEFAULT NULL,
  `translation` text DEFAULT NULL,
  `options` longtext NOT NULL,
  `correct_key` varchar(5) NOT NULL,
  `explanation` text DEFAULT NULL,
  `material_reference` text DEFAULT NULL,
  `validation_status` enum('valid','needs_review','rejected') NOT NULL DEFAULT 'valid',
  `sort_order` int(11) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `audio_url` varchar(500) DEFAULT NULL,
  `image_url` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_qq_quiz` (`quiz_id`),
  KEY `idx_qq_mat` (`material_id`),
  KEY `idx_qq_cat` (`category`)
) ENGINE=InnoDB AUTO_INCREMENT=59 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_quiz_questions`
  ADD COLUMN IF NOT EXISTS `quiz_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `material_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `category` enum('Vocabulary','Grammar','Kanji','Reading','Listening','Situasional') NOT NULL DEFAULT 'Vocabulary',
  ADD COLUMN IF NOT EXISTS `category_label` varchar(100) NULL DEFAULT '? Vocabulary',
  ADD COLUMN IF NOT EXISTS `difficulty` enum('easy','medium','hard') NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS `passage` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `question` text NOT NULL ,
  ADD COLUMN IF NOT EXISTS `word_jp` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `furigana` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `translation` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `options` longtext NOT NULL ,
  ADD COLUMN IF NOT EXISTS `correct_key` varchar(5) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `explanation` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `material_reference` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `validation_status` enum('valid','needs_review','rejected') NOT NULL DEFAULT 'valid',
  ADD COLUMN IF NOT EXISTS `sort_order` int(11) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `audio_url` varchar(500) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `image_url` varchar(500) NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_quizzes` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `class_id` int(10) unsigned DEFAULT NULL,
  `class_name` varchar(150) DEFAULT 'N5 Pagi',
  `material_id` int(10) unsigned DEFAULT NULL,
  `meeting_id` int(11) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `bab` varchar(100) DEFAULT 'Bab 05',
  `level` varchar(20) DEFAULT 'N5',
  `curriculum_source` varchar(100) DEFAULT 'Japan Foundation / Minna no Nihongo',
  `quiz_type` enum('daily','review','remedial','general') NOT NULL DEFAULT 'daily',
  `total_questions` int(11) NOT NULL DEFAULT 10,
  `duration_minutes` int(11) NOT NULL DEFAULT 20,
  `status` enum('draft','ai_validated','sensei_review','published','archived') NOT NULL DEFAULT 'draft',
  `scheduled_date` date DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `published_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `assessment_kind` enum('quiz','ukom') NOT NULL DEFAULT 'quiz',
  `passing_score` decimal(5,2) NOT NULL DEFAULT 75.00,
  PRIMARY KEY (`id`),
  KEY `idx_qz_class` (`class_id`),
  KEY `idx_qz_mat` (`material_id`),
  KEY `idx_qz_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=28 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_quizzes`
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `class_name` varchar(150) NULL DEFAULT 'N5 Pagi',
  ADD COLUMN IF NOT EXISTS `material_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `meeting_id` int(11) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `title` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `bab` varchar(100) NULL DEFAULT 'Bab 05',
  ADD COLUMN IF NOT EXISTS `level` varchar(20) NULL DEFAULT 'N5',
  ADD COLUMN IF NOT EXISTS `curriculum_source` varchar(100) NULL DEFAULT 'Japan Foundation / Minna no Nihongo',
  ADD COLUMN IF NOT EXISTS `quiz_type` enum('daily','review','remedial','general') NOT NULL DEFAULT 'daily',
  ADD COLUMN IF NOT EXISTS `total_questions` int(11) NOT NULL DEFAULT '10',
  ADD COLUMN IF NOT EXISTS `duration_minutes` int(11) NOT NULL DEFAULT '20',
  ADD COLUMN IF NOT EXISTS `status` enum('draft','ai_validated','sensei_review','published','archived') NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS `scheduled_date` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_by` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `published_at` datetime NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `assessment_kind` enum('quiz','ukom') NOT NULL DEFAULT 'quiz',
  ADD COLUMN IF NOT EXISTS `passing_score` decimal(5,2) NOT NULL DEFAULT '75.00';

CREATE TABLE IF NOT EXISTS `lms_sensei` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned DEFAULT NULL,
  `nip` varchar(50) NOT NULL,
  `name_romaji` varchar(150) NOT NULL,
  `name_kanji` varchar(100) DEFAULT NULL,
  `teacher_type` enum('local','native') NOT NULL DEFAULT 'local',
  `jlpt_cert` varchar(50) NOT NULL DEFAULT 'N2',
  `specialization` varchar(255) NOT NULL,
  `assigned_classes` varchar(255) DEFAULT NULL,
  `email` varchar(150) NOT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `photo` mediumtext DEFAULT NULL,
  `total_teaching_hours` int(11) NOT NULL DEFAULT 120,
  `rating` decimal(2,1) NOT NULL DEFAULT 4.8,
  `status` enum('active','leave','inactive') NOT NULL DEFAULT 'active',
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nip` (`nip`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_sensei`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `nip` varchar(50) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `name_romaji` varchar(150) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `name_kanji` varchar(100) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `teacher_type` enum('local','native') NOT NULL DEFAULT 'local',
  ADD COLUMN IF NOT EXISTS `jlpt_cert` varchar(50) NOT NULL DEFAULT 'N2',
  ADD COLUMN IF NOT EXISTS `specialization` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `assigned_classes` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `email` varchar(150) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `phone` varchar(50) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `photo` mediumtext NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `total_teaching_hours` int(11) NOT NULL DEFAULT '120',
  ADD COLUMN IF NOT EXISTS `rating` decimal(2,1) NOT NULL DEFAULT '4.8',
  ADD COLUMN IF NOT EXISTS `status` enum('active','leave','inactive') NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS `created_at` datetime NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_sensei_credentials` (
  `user_id` int(10) unsigned NOT NULL,
  `password_hash` varchar(255) DEFAULT NULL,
  `must_change_password` tinyint(1) NOT NULL DEFAULT 1,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_lms_sensei_credentials_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_sensei_credentials`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `password_hash` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `must_change_password` tinyint(1) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `is_active` tinyint(1) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_settings` (
  `setting_key` varchar(64) NOT NULL,
  `setting_value` text DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_settings`
  ADD COLUMN IF NOT EXISTS `setting_key` varchar(64) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `setting_value` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_student_badges` (
  `student_id` int(10) unsigned NOT NULL,
  `barcode_token` char(48) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `issued_by` int(10) unsigned DEFAULT NULL,
  `issued_at` datetime NOT NULL DEFAULT current_timestamp(),
  `rotated_at` datetime DEFAULT NULL,
  PRIMARY KEY (`student_id`),
  UNIQUE KEY `uq_lms_student_badge_token` (`barcode_token`),
  KEY `fk_lms_student_badge_issuer` (`issued_by`),
  CONSTRAINT `fk_lms_student_badge_issuer` FOREIGN KEY (`issued_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_student_badges`
  ADD COLUMN IF NOT EXISTS `student_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `barcode_token` char(48) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `is_active` tinyint(1) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `issued_by` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `issued_at` datetime NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `rotated_at` datetime NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_student_competencies` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `competency_id` int(10) unsigned NOT NULL,
  `status` enum('not_started','in_progress','achieved','mastered') DEFAULT 'in_progress',
  `achieved_at` timestamp NULL DEFAULT NULL,
  `verified_by` int(10) unsigned DEFAULT NULL,
  `evidence_session_id` int(10) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_comp` (`user_id`,`competency_id`),
  KEY `idx_user` (`user_id`),
  KEY `idx_comp` (`competency_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_student_competencies`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `competency_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `status` enum('not_started','in_progress','achieved','mastered') NULL DEFAULT 'in_progress',
  ADD COLUMN IF NOT EXISTS `achieved_at` timestamp NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `verified_by` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `evidence_session_id` int(10) unsigned NULL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `lms_student_credentials` (
  `user_id` int(10) unsigned NOT NULL,
  `password_hash` varchar(255) DEFAULT NULL,
  `must_change_password` tinyint(1) NOT NULL DEFAULT 1,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_lms_student_credentials_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_student_credentials`
  ADD COLUMN IF NOT EXISTS `user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `password_hash` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `must_change_password` tinyint(1) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `is_active` tinyint(1) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_student_daily_attendance` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `student_id` int(10) unsigned NOT NULL,
  `attendance_date` date NOT NULL,
  `check_in_at` datetime DEFAULT NULL,
  `check_out_at` datetime DEFAULT NULL,
  `check_in_by` int(10) unsigned DEFAULT NULL,
  `check_out_by` int(10) unsigned DEFAULT NULL,
  `status` varchar(24) NOT NULL DEFAULT 'hadir',
  `source` varchar(32) NOT NULL DEFAULT 'navuda_card',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lms_student_daily_date` (`student_id`,`attendance_date`),
  KEY `idx_lms_student_daily_date` (`attendance_date`,`check_in_at`),
  KEY `fk_lms_student_daily_checkin_by` (`check_in_by`),
  KEY `fk_lms_student_daily_checkout_by` (`check_out_by`),
  CONSTRAINT `fk_lms_student_daily_checkin_by` FOREIGN KEY (`check_in_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_lms_student_daily_checkout_by` FOREIGN KEY (`check_out_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `lms_student_daily_attendance`
  ADD COLUMN IF NOT EXISTS `student_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `attendance_date` date NOT NULL ,
  ADD COLUMN IF NOT EXISTS `check_in_at` datetime NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `check_out_at` datetime NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `check_in_by` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `check_out_by` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` varchar(24) NOT NULL DEFAULT 'hadir',
  ADD COLUMN IF NOT EXISTS `source` varchar(32) NOT NULL DEFAULT 'navuda_card',
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `updated_at` datetime NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_submissions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `task_id` int(11) NOT NULL,
  `siswa_id` int(11) NOT NULL,
  `submission_text` text DEFAULT NULL,
  `submission_file` varchar(255) DEFAULT NULL,
  `status` varchar(50) DEFAULT 'submitted',
  `grade` varchar(10) DEFAULT NULL,
  `feedback` text DEFAULT NULL,
  `submitted_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `task_id` (`task_id`),
  CONSTRAINT `lms_submissions_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `lms_tasks` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_submissions`
  ADD COLUMN IF NOT EXISTS `task_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `siswa_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `submission_text` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `submission_file` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` varchar(50) NULL DEFAULT 'submitted',
  ADD COLUMN IF NOT EXISTS `grade` varchar(10) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `feedback` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `submitted_at` timestamp NOT NULL DEFAULT current_timestamp();

CREATE TABLE IF NOT EXISTS `lms_tasks` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `meeting_id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `due_date` datetime DEFAULT NULL,
  `file_attachment` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `category` varchar(50) DEFAULT 'tugas',
  `class_id` int(10) unsigned DEFAULT NULL,
  `subtitle` varchar(255) DEFAULT NULL,
  `task_type` varchar(60) DEFAULT 'Tugas Individu',
  `total_points` int(11) DEFAULT 100,
  `criteria_json` text DEFAULT NULL,
  `status` varchar(40) DEFAULT 'Aktif',
  PRIMARY KEY (`id`),
  KEY `meeting_id` (`meeting_id`),
  CONSTRAINT `lms_tasks_ibfk_1` FOREIGN KEY (`meeting_id`) REFERENCES `lms_meetings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_tasks`
  ADD COLUMN IF NOT EXISTS `meeting_id` int(11) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `title` varchar(255) NOT NULL ,
  ADD COLUMN IF NOT EXISTS `description` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `due_date` datetime NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `file_attachment` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  ADD COLUMN IF NOT EXISTS `category` varchar(50) NULL DEFAULT 'tugas',
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `subtitle` varchar(255) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `task_type` varchar(60) NULL DEFAULT 'Tugas Individu',
  ADD COLUMN IF NOT EXISTS `total_points` int(11) NULL DEFAULT '100',
  ADD COLUMN IF NOT EXISTS `criteria_json` text NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `status` varchar(40) NULL DEFAULT 'Aktif';

CREATE TABLE IF NOT EXISTS `lms_teaching_assignments` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `class_id` int(10) unsigned NOT NULL,
  `sensei_user_id` int(10) unsigned NOT NULL,
  `starts_on` date NOT NULL,
  `ends_on` date DEFAULT NULL,
  `is_active` tinyint(4) NOT NULL DEFAULT 1,
  `assigned_by` int(10) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `class_id` (`class_id`,`sensei_user_id`,`starts_on`),
  KEY `sensei_user_id` (`sensei_user_id`),
  KEY `assigned_by` (`assigned_by`),
  CONSTRAINT `lms_teaching_assignments_ibfk_1` FOREIGN KEY (`class_id`) REFERENCES `lms_classes` (`id`),
  CONSTRAINT `lms_teaching_assignments_ibfk_2` FOREIGN KEY (`sensei_user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `lms_teaching_assignments_ibfk_3` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`),
  CONSTRAINT `CONSTRAINT_1` CHECK (`ends_on` is null or `ends_on` >= `starts_on`),
  CONSTRAINT `CONSTRAINT_2` CHECK (`is_active` in (0,1))
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `lms_teaching_assignments`
  ADD COLUMN IF NOT EXISTS `class_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `sensei_user_id` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `starts_on` date NOT NULL ,
  ADD COLUMN IF NOT EXISTS `ends_on` date NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `is_active` tinyint(4) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS `assigned_by` int(10) unsigned NOT NULL ,
  ADD COLUMN IF NOT EXISTS `created_at` datetime NOT NULL DEFAULT current_timestamp();

ALTER TABLE `accounting_audit_logs` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `accounting_idempotency` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `accounting_periods` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `accounting_source_documents` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `accounting_transactions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `accounts` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `asset_histories` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `asset_transfer_requests` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `assets` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `attendance_logs` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `auth_tokens` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `automation_logs` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `bank_reconciliations` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `bank_transfers` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `billing_invoices` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `billing_pembayaran` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `billing_siswa` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `billing_terkirim` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `budget_commitments` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `budget_realizations` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `budget_request_attachments` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `budget_request_history` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `budget_request_items` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `budget_requests` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `cash_bank_accounts` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `daily_reports` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `departments` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `employee_employment` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `employees` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `finance_records` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `finance_role_permissions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `financial_report_adjustments` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `invoice_clients` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `invoice_records` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `journal_entries` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `journal_lines` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `leave_requests` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `leave_types` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `leaves` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_activities` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_activity_completions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_agenda_pendidikan` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_announcements` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_attendance` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_attendance_sessions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_audit_logs` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_batches` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_class_enrollments` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_classes` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_competencies` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_course_completions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_courses` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_discussion_replies` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_discussion_topics` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_enrollments` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_grade_publications` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_gradebook_grades` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_gradebook_items` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_grades` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_kaiwa_scenarios` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_kaiwa_sessions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_kotoba_progress` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_lessons` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_material_progress` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_materials` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_meeting_assignments` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_meetings` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_modules` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_notifications` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_programs` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_quiz_answers` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_quiz_attempts` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_quiz_generation_jobs` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_quiz_questions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_quizzes` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_sensei` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_sensei_credentials` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_settings` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_student_badges` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_student_competencies` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_student_credentials` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_student_daily_attendance` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_submissions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_tasks` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lms_teaching_assignments` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `login_audit_log` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lpk_matching_job` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `lpk_nenkin` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `maintenance_schedules` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `matching_candidate_history` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `matching_jobs` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `matching_student_links` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `office_locations` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `overtime_requests` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `payment_allocations` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `payroll` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `payslips` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `peserta_intensif` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `positions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `reimbursements` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `roles` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `rpa_invoice_sequences` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `rpa_processed_registrations` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `salary_base_rates` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `salary_request_history` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `salary_requests` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `salary_slip_events` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `salary_slips` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `schema_migrations` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `settings` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `student_invoice_links` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `student_payment_submissions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `transactions` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `users` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `vendor_bills` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `vendors` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
