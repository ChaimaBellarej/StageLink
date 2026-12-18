<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('entreprise_photos', function (Blueprint $table) {
            $table->enum('category', ['bureaux', 'equipe', 'evenements', 'environnement'])->default('bureaux')->after('caption');
            $table->unsignedTinyInteger('sort_order')->default(0)->after('category');
        });
    }

    public function down(): void
    {
        Schema::table('entreprise_photos', function (Blueprint $table) {
            $table->dropColumn(['category', 'sort_order']);
        });
    }
};
