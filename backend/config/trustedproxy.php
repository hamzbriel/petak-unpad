<?php

$proxies = env('TRUSTED_PROXIES');

return [
    'proxies' => $proxies === '*' ? '*' : ($proxies ? array_map('trim', explode(',', $proxies)) : null),
];
