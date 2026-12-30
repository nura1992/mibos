<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RetailSetting extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'business', 'branch', 'address', 'sales_target', 'currency',
        'timezone', 'expiry_days', 'variance_threshold', 'receipt_footer',
        'notification_email', 'details',
    ];

    protected $casts = [
        'sales_target' => 'float',
        'variance_threshold' => 'float',
        'expiry_days' => 'integer',
        'details' => 'array',
    ];
}
