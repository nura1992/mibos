<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    // Execute Artisan commands synchronously. This also works with PHP-WASM,
    // where deferred PendingCommand objects can interrupt the test lifecycle.
    public $mockConsoleOutput = false;
}
