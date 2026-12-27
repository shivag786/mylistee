<?php

/**
 * What listee.org's own server adds to the static site (see public/.htaccess):
 *
 *  /b/{shop}     index.html with the shop's title, description, photo, schema.org data
 *                and menu written in, for search engines and WhatsApp / Facebook previews.
 *                The app then starts in it as always.
 *  /sitemap.xml  the live list of shops.
 *
 * Both come from the API and are kept for some minutes beside the site. When the API
 * cannot be reached, the last answer is used; without one the plain page is sent, so a
 * shop always opens. scripts/prerender.tsx copies this file to dist and fills in API.
 */
const API = '%API_BASE_URL%';
const KEEP_SECONDS = 600;
const WAIT_SECONDS = 2;

/** @return array{0: int, 1: string|null} the status (0 = not reached) and the body */
function ask($url)
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => WAIT_SECONDS,
        CURLOPT_TIMEOUT => WAIT_SECONDS,
        CURLOPT_HTTPHEADER => ['Accept: application/json, application/xml'],
    ]);
    $body = curl_exec($ch);
    $status = $body === false ? 0 : (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);

    return [$status, $body === false ? null : $body];
}

/** The answer of the API, from the kept copy while that is fresh. @return array{0: int, 1: string|null} */
function kept($url, $name)
{
    $dir = dirname(__DIR__).'/listee_site_cache';
    $file = $dir.'/'.$name;
    if (is_file($file) && time() - filemtime($file) < KEEP_SECONDS) {
        return [200, (string) file_get_contents($file)];
    }

    [$status, $body] = ask($url);
    if ($status === 200) {
        if (is_dir($dir) || @mkdir($dir, 0700, true)) {
            $new = $file.'.'.getmypid();
            if (@file_put_contents($new, $body) !== false) {
                @rename($new, $file);
            }
        }
    } elseif ($status === 404) {
        @unlink($file);
    } elseif (is_file($file)) {
        // Not reached: the old copy again, and no new try for a while.
        @touch($file);

        return [200, (string) file_get_contents($file)];
    }

    return [$status, $body];
}

function e($text)
{
    return htmlspecialchars((string) $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** The plain page with the shop written in. */
function shopPage($html, array $shop)
{
    foreach (['~<title>.*?</title>~is', '~<meta\s+name="description".*?/>~is', '~<meta\s+property="og:(title|description|image|url)"[^>]*>~i', '~<meta\s+name="twitter:(title|description|image)"[^>]*>~i'] as $tag) {
        $html = preg_replace($tag, '', $html);
    }

    $head = ['<title>'.e($shop['title']).'</title>', '<link rel="canonical" href="'.e($shop['url']).'" />', '<meta property="og:url" content="'.e($shop['url']).'" />'];
    foreach (['name="description"', 'property="og:description"', 'name="twitter:description"'] as $key) {
        $head[] = '<meta '.$key.' content="'.e($shop['description']).'" />';
    }
    foreach (['property="og:title"', 'name="twitter:title"'] as $key) {
        $head[] = '<meta '.$key.' content="'.e($shop['title']).'" />';
    }
    foreach ($shop['image'] ? ['property="og:image"', 'name="twitter:image"'] : [] as $key) {
        $head[] = '<meta '.$key.' content="'.e($shop['image']).'" />';
    }
    $head[] = '<script type="application/ld+json" data-seo="shop-jsonld">'.json_encode($shop['jsonLd'], JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES).'</script>';

    $words = '<h1>'.e($shop['name']).'</h1><p>'.e($shop['description']).'</p>';
    if ($shop['address'] || $shop['city']) {
        $words .= '<p>'.e(implode(', ', array_filter([$shop['address'], $shop['city']]))).'</p>';
    }
    if ($shop['hours']) {
        $words .= '<p>Open '.e($shop['hours']['opens']).' to '.e($shop['hours']['closes']).'</p>';
    }
    if ($shop['menu']) {
        $words .= '<h2>Menu</h2><ul>';
        foreach ($shop['menu'] as $item) {
            $words .= '<li>'.e($item['name']).', ₹'.e($item['price']).'</li>';
        }
        $words .= '</ul>';
    }
    $words .= '<ul>';
    foreach ($shop['moreShops'] as $other) {
        $words .= '<li><a href="/b/'.e(rawurlencode($other['slug'])).'">'.e($other['name']).'</a></li>';
    }
    $words .= '<li><a href="/">Listee home</a></li></ul>';

    $html = str_replace('</head>', '    '.implode("\n    ", $head)."\n  </head>", $html);

    return str_replace('<div id="root"></div>', '<div id="root"></div><noscript>'.$words.'</noscript>', $html);
}

$path = (string) parse_url((string) $_SERVER['REQUEST_URI'], PHP_URL_PATH);

if ($path === '/sitemap.xml') {
    [$status, $xml] = kept(preg_replace('~/api/.*$~', '', API).'/sitemap.xml', 'sitemap.xml');
    if ($status !== 200) {
        http_response_code(503);
        header('Retry-After: 600');
        exit;
    }
    header('Content-Type: application/xml; charset=UTF-8');
    echo $xml;
    exit;
}

header('Content-Type: text/html; charset=UTF-8');
$html = (string) file_get_contents(__DIR__.'/index.html');

if (preg_match('~^/b/([A-Za-z0-9-]{1,120})/?$~', $path, $found)) {
    $slug = strtolower($found[1]);
    [$status, $body] = kept(API.'/businesses/'.$slug.'/seo', 'shop-'.$slug.'.json');
    $answer = $status === 200 ? json_decode((string) $body, true) : null;
    if (isset($answer['data']['title'])) {
        $html = shopPage($html, $answer['data']);
    } elseif ($status === 404) {
        // The app says "Business not found"; search engines should drop the page.
        http_response_code(404);
    }
}

echo $html;
