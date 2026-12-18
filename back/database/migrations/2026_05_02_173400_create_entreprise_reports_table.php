<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up()
    {
        Schema::create('entreprise_reports', function (Blueprint $col) {
            $col->id();
            $col->foreignId('entreprise_id')->constrained('users')->onDelete('cascade');
            $col->foreignId('etudiant_id')->constrained('users')->onDelete('cascade');
            $col->string('reason');
            $col->text('description')->nullable();
            $col->string('status')->default('en_attente'); // en_attente, traite, rejete
            $col->timestamps();
        });
    }

    public function down()
    {
        Schema::dropIfExists('entreprise_reports');
    }
};
