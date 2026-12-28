<?php
/*
 * DentCo one-off: point old internal links at their final pages (Dec 28, 2026).
 * Temporary file. Delete it from the site root when finished.
 * Needs a logged-in administrator AND the key in the address.
 *   ?k=KEY               dry run: counts only, changes nothing
 *   ?k=KEY&mode=apply    saves the original rows to wp-content/uploads/dentco-relinks-backup-*.json, then writes
 *   ?k=KEY&mode=undo&f=dentco-relinks-backup-....json   puts every saved row back
 * Scope: wp_posts.post_content (not revisions) and wp_postmeta.meta_value. Serialized values are
 * unserialized, edited and serialized again so their lengths stay valid.
 */
require __DIR__ . '/wp-load.php';
if ( ! current_user_can( 'manage_options' ) || ( $_GET['k'] ?? '' ) !== '__TOKEN__' ) { status_header( 404 ); exit; }
@set_time_limit( 300 );
header( 'Content-Type: text/plain; charset=utf-8' );
global $wpdb;
$DL_PAIRS = [
  ['/aliso-viejo-body-shop  ->  /aliso-viejo-auto-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)aliso-viejo-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}aliso-viejo-auto-body-shop${2}${4}'],
  ['/auto-body-shop-laguna-hills  ->  /laguna-hills-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)auto-body-shop-laguna-hills(\\\\?/)?(\\\\?")#', '${1}${2}laguna-hills-body-shop${2}${4}'],
  ['/auto-body-shop-orange-county-ca  ->  /orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)auto-body-shop-orange-county-ca(\\\\?/)?(\\\\?")#', '${1}${2}orange-county${2}${4}'],
  ['/avoid-insurance-car-repair  ->  /shouldiuseinsurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)avoid-insurance-car-repair(\\\\?/)?(\\\\?")#', '${1}${2}shouldiuseinsurance${2}${4}'],
  ['/best-body-shop-orange-county  ->  /orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)best-body-shop-orange-county(\\\\?/)?(\\\\?")#', '${1}${2}orange-county${2}${4}'],
  ['/bmw-body-repair  ->  /bmw-auto-body-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)bmw-body-repair(\\\\?/)?(\\\\?")#', '${1}${2}bmw-auto-body-repair${2}${4}'],
  ['/bmw-body-repair-orange-county  ->  /bmw-auto-body-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)bmw-body-repair-orange-county(\\\\?/)?(\\\\?")#', '${1}${2}bmw-auto-body-repair${2}${4}'],
  ['/bmw-body-shop-near-me  ->  /bmw-auto-body-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)bmw-body-shop-near-me(\\\\?/)?(\\\\?")#', '${1}${2}bmw-auto-body-repair${2}${4}'],
  ['/body-shop-without-insurance  ->  /repair-car-without-insurance-claim/', '#(\\\\?"|dentco\\.us)(\\\\?/)body-shop-without-insurance(\\\\?/)?(\\\\?")#', '${1}${2}repair-car-without-insurance-claim${2}${4}'],
  ['/book-estimate  ->  /book-an-estimate/', '#(\\\\?"|dentco\\.us)(\\\\?/)book-estimate(\\\\?/)?(\\\\?")#', '${1}${2}book-an-estimate${2}${4}'],
  ['/bumper-repaint-cost  ->  /bumper-repair-cost-near-me/', '#(\\\\?"|dentco\\.us)(\\\\?/)bumper-repaint-cost(\\\\?/)?(\\\\?")#', '${1}${2}bumper-repair-cost-near-me${2}${4}'],
  ['/bumper-repair  ->  /bumper-repair-cost-near-me/', '#(\\\\?"|dentco\\.us)(\\\\?/)bumper-repair(\\\\?/)?(\\\\?")#', '${1}${2}bumper-repair-cost-near-me${2}${4}'],
  ['/bumper-repair-cost  ->  /bumper-repair-cost-near-me/', '#(\\\\?"|dentco\\.us)(\\\\?/)bumper-repair-cost(\\\\?/)?(\\\\?")#', '${1}${2}bumper-repair-cost-near-me${2}${4}'],
  ['/bumper-repair-cost-orange-county  ->  /bumper-repair-cost-near-me/', '#(\\\\?"|dentco\\.us)(\\\\?/)bumper-repair-cost-orange-county(\\\\?/)?(\\\\?")#', '${1}${2}bumper-repair-cost-near-me${2}${4}'],
  ['/carafx-insurance-impact  ->  /carfax-damage-reporting-rules/', '#(\\\\?"|dentco\\.us)(\\\\?/)carafx-insurance-impact(\\\\?/)?(\\\\?")#', '${1}${2}carfax-damage-reporting-rules${2}${4}'],
  ['/ceramic-coating  ->  /ceramic-coating-cost/', '#(\\\\?"|dentco\\.us)(\\\\?/)ceramic-coating(\\\\?/)?(\\\\?")#', '${1}${2}ceramic-coating-cost${2}${4}'],
  ['/complete-paint  ->  /cost-of-painting-a-car/', '#(\\\\?"|dentco\\.us)(\\\\?/)complete-paint(\\\\?/)?(\\\\?")#', '${1}${2}cost-of-painting-a-car${2}${4}'],
  ['/contact  ->  /contact-and-directions/', '#(\\\\?"|dentco\\.us)(\\\\?/)contact(\\\\?/)?(\\\\?")#', '${1}${2}contact-and-directions${2}${4}'],
  ['/corona-del-mar-body-shop  ->  /corona-del-mar-auto-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)corona-del-mar-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}corona-del-mar-auto-body-shop${2}${4}'],
  ['/deductible-vs-repair-cost  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)deductible-vs-repair-cost(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}'],
  ['/dentco-pays-deductibles  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)dentco-pays-deductibles(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}'],
  ['/does-a-repair-affect-my-carfax-or-insurance  ->  /does-a-minor-accident-go-on-carfax/', '#(\\\\?"|dentco\\.us)(\\\\?/)does-a-repair-affect-my-carfax-or-insurance(\\\\?/)?(\\\\?")#', '${1}${2}does-a-minor-accident-go-on-carfax${2}${4}'],
  ['/full-paint-job-cost  ->  /cost-of-painting-a-car/', '#(\\\\?"|dentco\\.us)(\\\\?/)full-paint-job-cost(\\\\?/)?(\\\\?")#', '${1}${2}cost-of-painting-a-car${2}${4}'],
  ['/guides/should-i-use-insurance  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)guides\\\\?/should-i-use-insurance(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}'],
  ['/how-much-does-dent-repair-cost  ->  /car-dent-repair-price/', '#(\\\\?"|dentco\\.us)(\\\\?/)how-much-does-dent-repair-cost(\\\\?/)?(\\\\?")#', '${1}${2}car-dent-repair-price${2}${4}'],
  ['/how-much-does-it-cost-to-paint-a-car  ->  /cost-of-painting-a-car/', '#(\\\\?"|dentco\\.us)(\\\\?/)how-much-does-it-cost-to-paint-a-car(\\\\?/)?(\\\\?")#', '${1}${2}cost-of-painting-a-car${2}${4}'],
  ['/insurance-vs-out-of-pocket-auto-body-repair  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)insurance-vs-out-of-pocket-auto-body-repair(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}'],
  ['/irvine-body-shop  ->  /irvine-auto-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)irvine-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}irvine-auto-body-shop${2}${4}'],
  ['/is-it-better-to-pay-out-of-pocket-for-car-repair  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)is-it-better-to-pay-out-of-pocket-for-car-repair(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}'],
  ['/laguna-beach-body-shop  ->  /laguna-beach-auto-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)laguna-beach-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}laguna-beach-auto-body-shop${2}${4}'],
  ['/laguna-hills-auto-body-shop  ->  /laguna-hills-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)laguna-hills-auto-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}laguna-hills-body-shop${2}${4}'],
  ['/laguna-niguel-body-shop  ->  /laguna-niguel-auto-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)laguna-niguel-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}laguna-niguel-auto-body-shop${2}${4}'],
  ['/lake-forest-body-shop  ->  /lake-forest-auto-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)lake-forest-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}lake-forest-auto-body-shop${2}${4}'],
  ['/lexus-body-repair  ->  /lexus-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)lexus-body-repair(\\\\?/)?(\\\\?")#', '${1}${2}lexus-body-repair-orange-county${2}${4}'],
  ['/lifetime-warranty-details-2  ->  /lifetime-warranty-details/', '#(\\\\?"|dentco\\.us)(\\\\?/)lifetime-warranty-details-2(\\\\?/)?(\\\\?")#', '${1}${2}lifetime-warranty-details${2}${4}'],
  ['/lucid-body-shop  ->  /lucid-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)lucid-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}lucid-body-repair-orange-county${2}${4}'],
  ['/mercedes-body-repair  ->  /mercedes-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)mercedes-body-repair(\\\\?/)?(\\\\?")#', '${1}${2}mercedes-body-repair-orange-county${2}${4}'],
  ['/mercedes-body-shop-near-me  ->  /mercedes-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)mercedes-body-shop-near-me(\\\\?/)?(\\\\?")#', '${1}${2}mercedes-body-repair-orange-county${2}${4}'],
  ['/minor-accident-repair-cost  ->  /is-it-worth-fixing-minor-car-damage/', '#(\\\\?"|dentco\\.us)(\\\\?/)minor-accident-repair-cost(\\\\?/)?(\\\\?")#', '${1}${2}is-it-worth-fixing-minor-car-damage${2}${4}'],
  ['/mission-viejo-body-shop  ->  /mission-viejo-auto-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)mission-viejo-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}mission-viejo-auto-body-shop${2}${4}'],
  ['/newport-coast-body-shop  ->  /newport-coast-auto-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)newport-coast-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}newport-coast-auto-body-shop${2}${4}'],
  ['/our-unique-service/bmw-body-repair  ->  /bmw-auto-body-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)our-unique-service\\\\?/bmw-body-repair(\\\\?/)?(\\\\?")#', '${1}${2}bmw-auto-body-repair${2}${4}'],
  ['/our-unique-service/bumper-repair  ->  /bumper-repair-cost-near-me/', '#(\\\\?"|dentco\\.us)(\\\\?/)our-unique-service\\\\?/bumper-repair(\\\\?/)?(\\\\?")#', '${1}${2}bumper-repair-cost-near-me${2}${4}'],
  ['/our-unique-service/complete-paint  ->  /cost-of-painting-a-car/', '#(\\\\?"|dentco\\.us)(\\\\?/)our-unique-service\\\\?/complete-paint(\\\\?/)?(\\\\?")#', '${1}${2}cost-of-painting-a-car${2}${4}'],
  ['/our-unique-service/lexus-body-repair  ->  /lexus-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)our-unique-service\\\\?/lexus-body-repair(\\\\?/)?(\\\\?")#', '${1}${2}lexus-body-repair-orange-county${2}${4}'],
  ['/our-unique-service/mercedes-body-repair  ->  /mercedes-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)our-unique-service\\\\?/mercedes-body-repair(\\\\?/)?(\\\\?")#', '${1}${2}mercedes-body-repair-orange-county${2}${4}'],
  ['/our-unique-service/tesla-body-repair  ->  /tesla-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)our-unique-service\\\\?/tesla-body-repair(\\\\?/)?(\\\\?")#', '${1}${2}tesla-body-repair-orange-county${2}${4}'],
  ['/paintless-dent-repair-cost  ->  /pdr-vs-traditional-paint-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)paintless-dent-repair-cost(\\\\?/)?(\\\\?")#', '${1}${2}pdr-vs-traditional-paint-repair${2}${4}'],
  ['/pdr-vs-traditional-repair  ->  /pdr-vs-traditional-paint-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)pdr-vs-traditional-repair(\\\\?/)?(\\\\?")#', '${1}${2}pdr-vs-traditional-paint-repair${2}${4}'],
  ['/porsche-auto-body-irvine  ->  /porsche-collision-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)porsche-auto-body-irvine(\\\\?/)?(\\\\?")#', '${1}${2}porsche-collision-repair${2}${4}'],
  ['/porsche-body-shop-near-me  ->  /porsche-body-repair-irvine/', '#(\\\\?"|dentco\\.us)(\\\\?/)porsche-body-shop-near-me(\\\\?/)?(\\\\?")#', '${1}${2}porsche-body-repair-irvine${2}${4}'],
  ['/quick-bumper-repair  ->  /bumper-repair-cost-near-me/', '#(\\\\?"|dentco\\.us)(\\\\?/)quick-bumper-repair(\\\\?/)?(\\\\?")#', '${1}${2}bumper-repair-cost-near-me${2}${4}'],
  ['/repair-vs-replace-cost  ->  /repair-vs-replace-bumper-cost/', '#(\\\\?"|dentco\\.us)(\\\\?/)repair-vs-replace-cost(\\\\?/)?(\\\\?")#', '${1}${2}repair-vs-replace-bumper-cost${2}${4}'],
  ['/rivian-body-shop  ->  /rivian-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)rivian-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}rivian-body-repair-orange-county${2}${4}'],
  ['/same-day-dent-repair  ->  /1-day-collision-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)same-day-dent-repair(\\\\?/)?(\\\\?")#', '${1}${2}1-day-collision-repair${2}${4}'],
  ['/san-juan-capistrano-auto-body-shop  ->  /san-juan-capistrano-body-shop/', '#(\\\\?"|dentco\\.us)(\\\\?/)san-juan-capistrano-auto-body-shop(\\\\?/)?(\\\\?")#', '${1}${2}san-juan-capistrano-body-shop${2}${4}'],
  ['/services/paintless-dent-repair  ->  /pdr-vs-traditional-paint-repair/', '#(\\\\?"|dentco\\.us)(\\\\?/)services\\\\?/paintless-dent-repair(\\\\?/)?(\\\\?")#', '${1}${2}pdr-vs-traditional-paint-repair${2}${4}'],
  ['/should-i-go-through-insurance-for-a-dent  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)should-i-go-through-insurance-for-a-dent(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}'],
  ['/tesla-body-repair-cost  ->  /tesla-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)tesla-body-repair-cost(\\\\?/)?(\\\\?")#', '${1}${2}tesla-body-repair-orange-county${2}${4}'],
  ['/tesla-body-shop-near-me  ->  /tesla-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)tesla-body-shop-near-me(\\\\?/)?(\\\\?")#', '${1}${2}tesla-body-repair-orange-county${2}${4}'],
  ['/tesla-repair-cost  ->  /tesla-body-repair-orange-county/', '#(\\\\?"|dentco\\.us)(\\\\?/)tesla-repair-cost(\\\\?/)?(\\\\?")#', '${1}${2}tesla-body-repair-orange-county${2}${4}'],
  ['/use-auto-insurance-or-pay-out-of-pocket  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)use-auto-insurance-or-pay-out-of-pocket(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}'],
  ['/wheel-repair  ->  /bumper-repair-cost-near-me/', '#(\\\\?"|dentco\\.us)(\\\\?/)wheel-repair(\\\\?/)?(\\\\?")#', '${1}${2}bumper-repair-cost-near-me${2}${4}'],
  ['/when-should-i-use-insurance  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)when-should-i-use-insurance(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}'],
  ['/will-a-claim-raise-my-insurance-premium  ->  /out-of-pocket-vs-insurance/', '#(\\\\?"|dentco\\.us)(\\\\?/)will-a-claim-raise-my-insurance-premium(\\\\?/)?(\\\\?")#', '${1}${2}out-of-pocket-vs-insurance${2}${4}']
];

$mode   = $_GET['mode'] ?? 'dry';
$counts = array_fill( 0, count( $DL_PAIRS ), 0 );
$updir  = wp_upload_dir()['basedir'];

function dl_str( $s, &$hits ) {
	global $DL_PAIRS;
	foreach ( $DL_PAIRS as $i => $p ) {
		$s = preg_replace( $p[1], $p[2], $s, -1, $n );
		if ( $n ) { $hits[ $i ] = ( $hits[ $i ] ?? 0 ) + $n; }
	}
	return $s;
}
// Quote marks around the whole value let a bare stored address (an ACF URL field) match too.
function dl_bare( $s, &$hits ) { return substr( dl_str( '"' . $s . '"', $hits ), 1, -1 ); }
function dl_walk( $v, &$hits, &$ok ) {
	if ( is_string( $v ) ) { return dl_bare( $v, $hits ); }
	if ( is_array( $v ) ) { foreach ( $v as $k => $x ) { $v[ $k ] = dl_walk( $x, $hits, $ok ); } return $v; }
	if ( is_object( $v ) ) { $ok = false; }
	return $v;
}
function dl_value( $val, &$hits, &$note ) {
	if ( is_serialized( $val ) ) {
		$data = @unserialize( $val, [ 'allowed_classes' => false ] );
		if ( false === $data && 'b:0;' !== $val ) { $note = 'unreadable serialized value, skipped'; return $val; }
		$ok = true; $h = [];
		$new = dl_walk( $data, $h, $ok );
		if ( ! $ok ) { $note = 'holds objects, skipped'; return $val; }
		if ( ! $h ) { return $val; }
		foreach ( $h as $i => $n ) { $hits[ $i ] = ( $hits[ $i ] ?? 0 ) + $n; }
		return serialize( $new );
	}
	return dl_bare( $val, $hits );
}

if ( 'undo' === $mode ) {
	$f = basename( $_GET['f'] ?? '' );
	$rows = json_decode( (string) @file_get_contents( "$updir/$f" ), true );
	if ( ! $rows ) { exit( "Backup file not found or empty: $f\n" ); }
	foreach ( $rows as $r ) {
		if ( 'post' === $r['t'] ) { $wpdb->update( $wpdb->posts, [ 'post_content' => $r['v'] ], [ 'ID' => $r['id'] ] ); clean_post_cache( $r['id'] ); }
		else { $wpdb->update( $wpdb->postmeta, [ 'meta_value' => $r['v'] ], [ 'meta_id' => $r['id'] ] ); wp_cache_delete( $r['pid'], 'post_meta' ); }
	}
	if ( class_exists( '\Elementor\Plugin' ) ) { \Elementor\Plugin::$instance->files_manager->clear_cache(); }
	exit( 'Restored ' . count( $rows ) . " rows from $f\n" );
}

// Only rows that mention at least one old slug are read.
$likes = [];
foreach ( $DL_PAIRS as $p ) {
	$slug = trim( explode( '->', $p[0] )[0] );
	$last = basename( $slug );
	$likes[] = $wpdb->prepare( '%s', '%' . $wpdb->esc_like( $last ) . '%' );
}
$likes = array_unique( $likes );
$pc = implode( ' OR ', array_map( fn( $l ) => "post_content LIKE $l", $likes ) );
$mc = implode( ' OR ', array_map( fn( $l ) => "meta_value LIKE $l", $likes ) );
$posts = $wpdb->get_results( "SELECT ID, post_type, post_name, post_content FROM {$wpdb->posts} WHERE post_type NOT IN ('revision','od_url_metrics') AND ($pc)" );
$metas = $wpdb->get_results( "SELECT m.meta_id, m.post_id, m.meta_key, m.meta_value, p.post_name, p.post_type FROM {$wpdb->postmeta} m JOIN {$wpdb->posts} p ON p.ID = m.post_id WHERE p.post_type NOT IN ('revision','od_url_metrics') AND ($mc)" );

$changes = []; $backup = []; $skipped = [];
foreach ( $posts as $r ) {
	$h = []; $note = '';
	$new = dl_str( $r->post_content, $h );
	if ( $new !== $r->post_content ) {
		$changes[] = [ 'post', $r->ID, $r->ID, "post_content", $r->post_type, $r->post_name, $h, $new ];
		$backup[]  = [ 't' => 'post', 'id' => (int) $r->ID, 'pid' => (int) $r->ID, 'v' => $r->post_content ];
	}
}
foreach ( $metas as $r ) {
	$h = []; $note = '';
	$new = dl_value( $r->meta_value, $h, $note );
	if ( $note ) { $skipped[] = "meta {$r->meta_id} {$r->meta_key} on {$r->post_type} {$r->post_name}: $note"; }
	if ( $new !== $r->meta_value ) {
		$changes[] = [ 'meta', $r->meta_id, $r->post_id, $r->meta_key, $r->post_type, $r->post_name, $h, $new ];
		$backup[]  = [ 't' => 'meta', 'id' => (int) $r->meta_id, 'pid' => (int) $r->post_id, 'v' => $r->meta_value ];
	}
}
foreach ( $changes as $c ) { foreach ( $c[6] as $i => $n ) { $counts[ $i ] += $n; } }

echo strtoupper( $mode ) . ' ' . gmdate( 'Y-m-d H:i' ) . " UTC\n";
echo 'Rows read: ' . count( $posts ) . ' post_content, ' . count( $metas ) . " meta\n";
echo 'Rows that would change: ' . count( $changes ) . "\n\nLinks per old address:\n";
foreach ( $DL_PAIRS as $i => $p ) { if ( $counts[ $i ] ) { printf( "%5d  %s\n", $counts[ $i ], $p[0] ); } }
echo "\nRows:\n";
foreach ( $changes as $c ) { printf( "  %s %d  %s on %s %s (%d links)\n", $c[0], $c[1], $c[3], $c[4], $c[5], array_sum( $c[6] ) ); }
if ( $skipped ) { echo "\nSkipped:\n  " . implode( "\n  ", $skipped ) . "\n"; }

if ( 'apply' === $mode && $changes ) {
	$file = 'dentco-relinks-backup-' . gmdate( 'Ymd-His' ) . '.json';
	if ( ! file_put_contents( "$updir/$file", wp_json_encode( $backup ) ) ) { exit( "\nBackup could not be written. Nothing changed.\n" ); }
	$check = json_decode( file_get_contents( "$updir/$file" ), true );
	if ( count( (array) $check ) !== count( $backup ) ) { exit( "\nBackup did not read back. Nothing changed.\n" ); }
	echo "\nBackup saved: wp-content/uploads/$file\n";
	$done = 0;
	foreach ( $changes as $c ) {
		if ( 'post' === $c[0] ) { $ok = $wpdb->update( $wpdb->posts, [ 'post_content' => $c[7] ], [ 'ID' => $c[1] ] ); clean_post_cache( $c[1] ); }
		else { $ok = $wpdb->update( $wpdb->postmeta, [ 'meta_value' => $c[7] ], [ 'meta_id' => $c[1] ] ); wp_cache_delete( $c[2], 'post_meta' ); }
		if ( false !== $ok ) { $done++; }
	}
	if ( class_exists( '\Elementor\Plugin' ) ) { \Elementor\Plugin::$instance->files_manager->clear_cache(); echo "Elementor CSS cleared.\n"; }
	echo "Rows written: $done of " . count( $changes ) . "\nUndo: ?k=KEY&mode=undo&f=$file\n";
}
