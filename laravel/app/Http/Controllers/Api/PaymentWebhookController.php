<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Sale;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Provider-to-server payment webhooks (Phase 5). No session/CSRF —
 * authenticity comes from per-provider signature verification over the
 * raw request body. A provider is only reachable when its secret is
 * configured in .env AND a verification spec exists below; otherwise
 * the endpoint answers 503 and the provider stays "disabled" in the UI.
 */
class PaymentWebhookController extends Controller
{
    public const SPEC_PROVIDERS = ['paystack', 'flutterwave', 'moniepoint'];

    public function __invoke(Request $request, string $provider): JsonResponse
    {
        $secret = (string) (config("manab.providerSecrets.{$provider}") ?? '');

        if ($secret === '' || ! in_array($provider, self::SPEC_PROVIDERS, true)) {
            return response()->json(['message' => 'Payment provider not configured.'], 503);
        }

        $raw = $request->getContent();

        $verified = match ($provider) {
            'paystack' => $this->verifyPaystack($request, $raw, $secret),
            'flutterwave' => $this->verifyFlutterwave($request, $secret),
            'moniepoint' => $this->verifyMoniepoint($request, $raw, $secret),
            default => false,
        };

        if (! $verified) {
            return response()->json(['message' => 'Invalid webhook signature.'], 401);
        }

        $payload = json_decode($raw, true);
        if (! is_array($payload)) {
            return response()->json(['message' => 'Invalid webhook payload.'], 400);
        }

        $parsed = match ($provider) {
            'paystack' => $this->parsePaystack($payload),
            'flutterwave' => $this->parseFlutterwave($payload),
            'moniepoint' => $this->parseMoniepoint($payload),
            default => null,
        };

        if (! $parsed || empty($parsed['ref'])) {
            return response()->json(['received' => true, 'ignored' => true]);
        }

        $payments = Payment::where('ref', $parsed['ref'])->get();
        if ($payments->isEmpty()) {
            return response()->json(['received' => true, 'ignored' => true]);
        }
        if ($payments->count() !== 1) {
            return response()->json([
                'received' => true, 'ignored' => true,
                'message' => 'Payment reference is ambiguous; reconcile it manually.',
            ], 422);
        }
        $payment = $payments->first();
        $sale = Sale::whereKey($parsed['ref'])->first();
        if ($sale && ((string) $payment->business !== (string) $sale->business
            || (string) $payment->branch !== (string) $sale->branch
            || abs((float) $payment->amount - (float) $sale->total) > 0.005)) {
            return response()->json(['message' => 'Payment does not match the branch sale; reconcile it manually.'], 422);
        }

        if ($parsed['amount'] !== null && abs($parsed['amount'] - (float) $payment->amount) > 0.005) {
            return response()->json(['message' => 'Webhook amount does not match the recorded payment.'], 422);
        }

        $payment->status = 'confirmed';
        $payment->save();

        return response()->json(['received' => true, 'status' => 'confirmed', 'ref' => $parsed['ref']]);
    }

    private function verifyPaystack(Request $request, string $raw, string $secret): bool
    {
        // x-paystack-signature = hex HMAC-SHA512(raw body, secret key)
        $signature = strtolower((string) $request->headers->get('x-paystack-signature', ''));
        $expected = hash_hmac('sha512', $raw, $secret);

        return hash_equals($expected, $signature);
    }

    private function verifyFlutterwave(Request $request, string $secret): bool
    {
        // verif-hash header must equal the configured secret hash verbatim
        $signature = (string) $request->headers->get('verif-hash', '');

        return $signature !== '' && hash_equals($secret, $signature);
    }

    private function verifyMoniepoint(Request $request, string $raw, string $secret): bool
    {
        // HMAC-SHA256 hex over the raw body; header name configurable until
        // confirmed against the live provider dashboard documentation.
        $header = strtolower((string) config('manab.moniepointSignatureHeader', 'x-moniepoint-signature'));
        $signature = strtolower((string) $request->headers->get($header, ''));
        $expected = hash_hmac('sha256', $raw, $secret);

        return hash_equals($expected, $signature);
    }

    private function parsePaystack(array $payload): ?array
    {
        if (($payload['event'] ?? null) !== 'charge.success' || ! isset($payload['data'])) {
            return null;
        }

        return [
            'ref' => $payload['data']['reference'] ?? null,
            'amount' => isset($payload['data']['amount']) ? ((float) $payload['data']['amount']) / 100 : null,
        ];
    }

    private function parseFlutterwave(array $payload): ?array
    {
        if (($payload['data']['status'] ?? null) !== 'successful') {
            return null;
        }

        return [
            'ref' => $payload['data']['tx_ref'] ?? null,
            'amount' => isset($payload['data']['amount']) ? (float) $payload['data']['amount'] : null,
        ];
    }

    private function parseMoniepoint(array $payload): ?array
    {
        $data = $payload['data'] ?? $payload;
        $ref = $data['transactionReference'] ?? $data['reference'] ?? $data['txRef'] ?? null;
        if (! $ref) {
            return null;
        }

        $amount = isset($data['amount']) ? (float) str_replace(',', '', (string) $data['amount']) : null;

        return ['ref' => $ref, 'amount' => $amount];
    }
}
