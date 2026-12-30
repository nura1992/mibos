<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Sale;
use Illuminate\Http\JsonResponse;

class PaymentController extends Controller
{
    public function transactions(): JsonResponse
    {
        $payments = Payment::orderByDesc('date')->orderByDesc('created_at')->get();
        $sales = Sale::query()->get(['id', 'branch', 'payment_method', 'total', 'created_at']);
        $salesByReference = $sales->keyBy('id');
        $salesByFingerprint = $sales->groupBy(fn (Sale $sale) => $this->fingerprint(
            $sale->created_at?->format('Y-m-d') ?? '',
            $sale->payment_method,
            (float) $sale->total
        ));

        $data = $payments->map(function (Payment $payment) use ($salesByReference, $salesByFingerprint) {
            $sale = $salesByReference->get($payment->ref);

            // Older demo/provider references do not contain the sale ID. Use a
            // branch only when the sale details identify exactly one match.
            if (! $sale) {
                $matches = $salesByFingerprint->get($this->fingerprint(
                    $payment->date->format('Y-m-d'),
                    $payment->method,
                    (float) $payment->amount
                ), collect());
                $sale = $matches->count() === 1 ? $matches->first() : null;
            }

            return array_merge($payment->toArray(), ['branch' => $sale?->branch]);
        })->values();

        return response()->json([
            'data' => $data,
            'providers' => $this->providersWithStatus(),
        ]);
    }

    private function fingerprint(string $date, string $method, float $amount): string
    {
        return $date . '|' . strtolower($method) . '|' . number_format($amount, 2, '.', '');
    }

    public function providers(): JsonResponse
    {
        // Providers flip to enabled server-side only when a webhook secret
        // is configured (env) AND a verification spec exists in
        // PaymentWebhookController. The UI must never claim otherwise.
        return response()->json(['data' => $this->providersWithStatus()]);
    }

    private function providersWithStatus(): array
    {
        $secrets = config('manab.providerSecrets', []);

        return collect(config('manab.providers', []))->map(function ($provider) use ($secrets) {
            $enabled = in_array($provider['id'], PaymentWebhookController::SPEC_PROVIDERS, true)
                && ! empty($secrets[$provider['id']] ?? null);

            return array_merge($provider, [
                'enabled' => $enabled,
                'note' => $enabled ? 'Webhook verification active' : $provider['note'],
            ]);
        })->values()->all();
    }
}
