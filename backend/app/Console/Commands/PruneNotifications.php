<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Notifications\DatabaseNotification;

class PruneNotifications extends Command
{
    protected $signature = 'notifications:prune {--days=30 : Delete read notifications older than this many days}';

    protected $description = 'Delete read notifications older than N days (unread ones are never deleted)';

    public function handle(): int
    {
        $days = max(1, (int) $this->option('days'));

        $deleted = DatabaseNotification::query()
            ->whereNotNull('read_at')
            ->where('read_at', '<', now()->subDays($days))
            ->delete();

        $this->info("Deleted {$deleted} read notification(s) older than {$days} days.");

        return self::SUCCESS;
    }
}
