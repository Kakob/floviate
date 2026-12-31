ALTER TABLE `session_requests` ADD `invitation` text;--> statement-breakpoint
CREATE UNIQUE INDEX `session_invite` ON `session_requests` (`invitation`);