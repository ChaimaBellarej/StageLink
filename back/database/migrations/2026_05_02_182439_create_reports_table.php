<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            
            // The person reporting
            $table->foreignId('reporter_id')->constrained('users')->onDelete('cascade');
            
            // Polymorphic target (Company, Comment, Review, etc.)
            $table->string('target_type');
            $table->unsignedBigInteger('target_id');
            $table->index(['target_type', 'target_id']);
            
            // Report Details
            $table->string('reason'); // abusive, spam, offensive, etc.
            $table->string('custom_reason')->nullable();
            $table->text('description')->nullable();
            
            // Status & Moderation
            $table->enum('status', ['pending', 'under_review', 'resolved', 'rejected'])->default('pending');
            $table->enum('priority', ['low', 'medium', 'high', 'urgent'])->default('medium');
            
            $table->text('admin_note')->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->onDelete('set null');
            $table->timestamp('resolved_at')->nullable();
            
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('reports');
    }
};
