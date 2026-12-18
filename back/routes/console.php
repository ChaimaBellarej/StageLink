<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('php {script?}', function ($script = null) {
    if (!$script) {
        $this->info('Starting interactive shell (Tinker)...');
        $this->call('tinker');
        return;
    }

    $path = base_path($script);
    if (file_exists($path)) {
        $this->info("Running script: $script");
        include $path;
    } else {
        $this->error("Script not found: $script");
    }
})->purpose('Run a local PHP script or start Tinker');
