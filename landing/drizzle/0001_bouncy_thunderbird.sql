CREATE TABLE `session_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`zone` text NOT NULL,
	`preferred_ms` integer NOT NULL,
	`status` text DEFAULT 'requested' NOT NULL,
	`payment_url` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `session_created` ON `session_requests` (`created_at`);--> statement-breakpoint
CREATE INDEX `session_time` ON `session_requests` (`preferred_ms`);--> statement-breakpoint
CREATE UNIQUE INDEX `session_link` ON `session_requests` (`payment_url`);