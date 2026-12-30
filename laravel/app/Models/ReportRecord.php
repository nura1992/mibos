<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReportRecord extends Model
{
    protected $table = 'reports';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = ['id', 'type', 'format', 'status'];
}
