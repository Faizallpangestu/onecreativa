<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require __DIR__.'/../config/database.php';

$statements=[
"CREATE TABLE IF NOT EXISTS lms_notifications (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 recipient_user_id INT UNSIGNED NOT NULL,
 event_key VARCHAR(160) NOT NULL,
 category VARCHAR(40) NOT NULL,
 title VARCHAR(255) NOT NULL,
 message VARCHAR(1000) NOT NULL,
 target_url VARCHAR(500) NOT NULL,
 related_type VARCHAR(40) NULL,
 related_id BIGINT UNSIGNED NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 read_at DATETIME NULL,
 UNIQUE KEY uq_lms_notification_recipient_event (recipient_user_id,event_key),
 INDEX idx_lms_notification_unread (recipient_user_id,read_at,created_at),
 CONSTRAINT fk_lms_notification_user FOREIGN KEY(recipient_user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
"CREATE TABLE IF NOT EXISTS lms_discussion_topics (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 class_id INT UNSIGNED NOT NULL,
 author_user_id INT UNSIGNED NOT NULL,
 title VARCHAR(255) NOT NULL,
 content TEXT NOT NULL,
 status ENUM('open','closed') NOT NULL DEFAULT 'open',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_lms_discussion_class (class_id,status,updated_at),
 INDEX idx_lms_discussion_author (author_user_id,created_at),
 CONSTRAINT fk_lms_discussion_class FOREIGN KEY(class_id) REFERENCES lms_classes(id) ON DELETE RESTRICT,
 CONSTRAINT fk_lms_discussion_author FOREIGN KEY(author_user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
"CREATE TABLE IF NOT EXISTS lms_discussion_replies (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 topic_id BIGINT UNSIGNED NOT NULL,
 author_user_id INT UNSIGNED NOT NULL,
 content TEXT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_lms_discussion_reply_topic (topic_id,created_at),
 INDEX idx_lms_discussion_reply_author (author_user_id,created_at),
 CONSTRAINT fk_lms_discussion_reply_topic FOREIGN KEY(topic_id) REFERENCES lms_discussion_topics(id) ON DELETE RESTRICT,
 CONSTRAINT fk_lms_discussion_reply_author FOREIGN KEY(author_user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
];

foreach($statements as $sql)$conn->query($sql);
echo "Skema notifikasi dan forum diskusi LMS siap.\n";
