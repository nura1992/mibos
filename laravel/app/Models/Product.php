<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'name', 'sku', 'category', 'brand', 'unit',
        'cost', 'price', 'stock', 'reorder', 'batch', 'expiry', 'supplier', 'status',
    ];

    protected $casts = [
        'cost' => 'float',
        'price' => 'float',
        'stock' => 'integer',
        'reorder' => 'integer',
        'expiry' => 'date',
    ];

    public static function deriveStatus(int $stock, int $reorder): string
    {
        if ($stock <= 0) {
            return 'out_of_stock';
        }

        return $stock <= $reorder ? 'low_stock' : 'active';
    }
}
