<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('reports')) {
            return;
        }

        Schema::create('reports', function (Blueprint $blueprint) {
            $blueprint->id();
            $blueprint->foreignId('reporter_id')->constrained('users')->onDelete('cascade');
            $blueprint->string('target_type'); // company, comment, review
            $blueprint->unsignedBigInteger('target_id');
            $blueprint->string('reason');
            $blueprint->string('custom_reason')->nullable();
            $blueprint->text('description')->nullable();
            
            $blueprint->enum('status', ['pending', 'under_review', 'resolved', 'rejected'])->default('pending');
            $blueprint->enum('priority', ['low', 'medium', 'high', 'urgent'])->default('medium');
            
            $blueprint->text('admin_note')->nullable();
            $blueprint->foreignId('resolved_by')->nullable()->constrained('users')->onDelete('set null');
            $blueprint->timestamp('resolved_at')->nullable();
            
            $blueprint->timestamps();
            
            $blueprint->index(['target_type', 'target_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reports');
    }
};
