<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RetailNotification extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'business', 'branch', 'dedupe_key', 'type', 'severity',
        'title', 'message', 'read_at',
    ];

    protected $casts = ['read_at' => 'datetime'];
}
