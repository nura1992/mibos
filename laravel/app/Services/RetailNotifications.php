<?php

namespace App\Services;

use App\Models\Product;
use App\Models\Payment;
use App\Models\RetailBatch;
use App\Models\RetailNotification;
use App\Models\RetailOperation;
use App\Models\RetailSetting;
use Illuminate\Support\Str;

class RetailNotifications
{
    public static function sync(array $context): void
    {
        $setting = RetailSetting::where('business', $context['business'])->where('branch', $context['branch'])->first();
        $expiryDays = (int) ($setting->expiry_days ?? 30);
        $threshold = (float) ($setting->variance_threshold ?? 1000);

        $products = RetailBranchScope::scope(Product::query(), $context)->get();
        foreach ($products as $product) {
            if ((int) $product->stock <= 0) {
                self::notify($context, 'stock', 'danger', 'low-stock:' . $product->id . ':out',
                    'Out of stock: ' . $product->name,
                    'Available quantity is zero. Reorder level is ' . (int) $product->reorder . '.');
            } elseif ((int) $product->stock <= (int) $product->reorder) {
                self::notify($context, 'stock', 'warning', 'low-stock:' . $product->id . ':low',
                    'Low stock: ' . $product->name,
                    'Available quantity is ' . (int) $product->stock . '; reorder level is ' . (int) $product->reorder . '.');
            }
        }

        $batches = RetailBranchScope::scope(RetailBatch::query(), $context)
            ->where('status', 'active')->whereNotNull('expiry_date')
            ->whereDate('expiry_date', '<=', now()->addDays($expiryDays)->toDateString())->get();
        foreach ($batches as $batch) {
            $expired = $batch->expiry_date && $batch->expiry_date->isBefore(now()->startOfDay());
            self::notify($context, 'expiry', $expired ? 'danger' : 'warning', 'expiry:' . $batch->id . ':' . optional($batch->expiry_date)->toDateString(),
                ($expired ? 'Expired batch: ' : 'Expiring batch: ') . $batch->batch_number,
                ($batch->product?->name ?? $batch->product_id) . ' · ' . (int) $batch->quantity . ' unit(s) · expiry ' . optional($batch->expiry_date)->toDateString());
        }

        $payments = RetailBranchScope::scope(Payment::query(), $context)->where('status', 'pending')->get();
        foreach ($payments as $payment) {
            self::notify($context, 'payment', 'warning', 'pending-payment:' . $payment->id,
                'Payment pending: ' . ($payment->ref ?: $payment->id),
                number_format((float) $payment->amount, 2) . ' ' . $context['business'] . ' · ' . $payment->method);
        }

        $approvals = RetailBranchScope::scope(RetailOperation::query(), $context)
            ->where('requires_approval', true)->where('status', 'pending')->get();
        foreach ($approvals as $operation) {
            self::notify($context, 'approval', 'info', 'approval:' . $operation->id . ':' . $operation->status,
                'Approval required: ' . $operation->reference,
                $operation->module . ' · ' . $operation->title);
        }

        $tills = RetailBranchScope::scope(RetailOperation::query(), $context)->where('module', 'tills')->get();
        foreach ($tills as $till) {
            $variance = abs((float) ($till->details['variance'] ?? 0));
            if ($variance >= $threshold && $variance > 0) {
                self::notify($context, 'cash_variance', 'danger', 'till-variance:' . $till->id . ':' . $variance,
                    'Cash drawer variance: ' . $till->title,
                    'Recorded variance is ' . number_format($variance, 2) . '; review the till count and shift.');
            }
        }
    }

    public static function notify(array $context, string $type, string $severity, string $dedupeKey, string $title, string $message): RetailNotification
    {
        $notification = RetailNotification::where('business', $context['business'])->where('branch', $context['branch'])
            ->where('dedupe_key', $dedupeKey)->first();
        if (! $notification) {
            do {
                $id = 'NTF-' . Str::upper(Str::random(10));
            } while (RetailNotification::whereKey($id)->exists());
            $notification = new RetailNotification([
                'id' => $id, 'business' => $context['business'], 'branch' => $context['branch'],
                'dedupe_key' => $dedupeKey,
            ]);
        }
        $notification->fill([
            'type' => $type, 'severity' => $severity, 'title' => $title, 'message' => $message,
        ])->save();

        return $notification;
    }
}
