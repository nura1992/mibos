<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'business', 'branch', 'date', 'provider', 'method', 'ref', 'amount', 'status', 'reconciled_at', 'reconciled_by',
    ];

    protected $casts = [
        'date' => 'date',
        'amount' => 'float',
        'reconciled_at' => 'datetime',
    ];
}
