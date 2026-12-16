<?php
/**
 * ONE-SHOT: home cleexs.net → /diagnostico/start (salta el formulario duplicado).
 * Subí a public_html y abrí:
 *   https://cleexs.net/cleexs-patch-home-start.php?key=cleexs-start-20261216
 * Luego borrá este archivo.
 */
if (!isset($_GET['key']) || $_GET['key'] !== 'cleexs-start-20261216') {
  http_response_code(403);
  exit('Forbidden');
}

header('Content-Type: text/plain; charset=utf-8');

$root = dirname(__DIR__);
if (!is_dir($root . '/public_html') && is_dir(__DIR__)) {
  $root = __DIR__; // si el script vive en public_html
}
$candidates = [
  __DIR__ . '/index.html',
  dirname(__DIR__) . '/public_html/index.html',
  $_SERVER['DOCUMENT_ROOT'] . '/index.html',
];

$path = null;
foreach ($candidates as $c) {
  if (is_file($c) && is_writable($c)) {
    $path = $c;
    break;
  }
}

if (!$path) {
  http_response_code(500);
  echo "No se encontró index.html escribible.\n";
  echo "Probados:\n" . implode("\n", $candidates) . "\n";
  exit;
}

$html = file_get_contents($path);
if ($html === false) {
  http_response_code(500);
  exit("No se pudo leer {$path}\n");
}

$from = "https://app.cleexs.net/diagnostico/crear";
$to = "https://app.cleexs.net/diagnostico/start";
$count = 0;
$next = str_replace($from, $to, $html, $count);

if ($count === 0 && strpos($html, $to) !== false) {
  echo "OK ya apuntaba a /diagnostico/start\npath={$path}\n";
  exit;
}

if ($count === 0) {
  http_response_code(500);
  exit("No encontré '{$from}' en {$path}\n");
}

if (file_put_contents($path, $next) === false) {
  http_response_code(500);
  exit("No se pudo escribir {$path}\n");
}

echo "OK parcheado {$count} ocurrencia(s)\npath={$path}\n{$from}\n→ {$to}\n";
echo "Borrá este script ahora.\n";
