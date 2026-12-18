<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('competences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('nom');
            $table->unsignedTinyInteger('niveau')->default(50);
            $table->string('priorite')->default('medium');
            $table->timestamps();

            $table->unique(['user_id', 'nom']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('competences');
    }
};
