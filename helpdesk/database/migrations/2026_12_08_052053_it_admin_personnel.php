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
        Schema::create('it_admin_personnel', function (Blueprint $table) {
            $table->id();
            $table->string('fname');
            $table->string('lname');
            $table->string('mname');
            $table->timestamps();
            $table->time('in_time');
            $table->time('out_time');
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('it_admin_personnel');
    }
};
