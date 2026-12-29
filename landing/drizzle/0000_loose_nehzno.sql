CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`version` text NOT NULL,
	`category` text NOT NULL,
	`message` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `feedback_time_idx` ON `feedback` (`created_at`);