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
        Schema::table('users', function (Blueprint $table) {
            $table->string('slogan')->nullable();
            $table->boolean('is_verified_partner')->default(false);
            $table->text('mission')->nullable();
            $table->text('vision')->nullable();
            $table->text('culture')->nullable();
            $table->json('avantages')->nullable();
            $table->json('domaines')->nullable();
            $table->json('technologies')->nullable();
            $table->string('cover_photo_path')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'slogan',
                'is_verified_partner',
                'mission',
                'vision',
                'culture',
                'avantages',
                'domaines',
                'technologies',
                'cover_photo_path',
            ]);
        });
    }
};
