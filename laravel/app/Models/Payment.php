<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'date', 'provider', 'method', 'ref', 'amount', 'status',
    ];

    protected $casts = [
        'date' => 'date',
        'amount' => 'float',
    ];
}
