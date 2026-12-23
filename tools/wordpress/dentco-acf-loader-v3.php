<?php
/**
 * Plugin Name: DentCo ACF Field Loader v3
 * Description: Admin utility to load ACF field values from JSON onto a selected page (City, Brand or Keyword field groups). Includes dry-run preview, automatic backup of overwritten values and one-click undo. Also supports exporting current ACF values as JSON. Does not modify page layout terms, Rank Math, page content or any non-ACF data. Deactivate when not in use.
 * Version: 3.0.0
 * Author: DentCo
 * Requires at least: 5.8
 * Requires PHP: 7.4
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
const DC_LOADER_BACKUP_META = '_dc_loader_backup'; // One backup row per page, overwritten on each write.
const DC_LOADER_MAX_BYTES   = 1048576;            // 1 MB upload cap.
/**
 * Field groups. Fields are read live from ACF, so new fields work without editing this plugin.
 */
function dc_loader_groups() {
	return array(
		'city'    => array( 'label' => 'City Page',    'acf_group' => 'group_dentco_city_page',    'term' => 'city-page' ),
		'brand'   => array( 'label' => 'Brand Page',   'acf_group' => 'group_dentco_brand_page',   'term' => 'brand-page' ),
		'keyword' => array( 'label' => 'Keyword Page', 'acf_group' => 'group_dentco_keyword_page', 'term' => 'keyword-page' ),
	);
}
/** name => ACF field array, tabs excluded. */
function dc_loader_fields( $acf_group ) {
	$out = array();
	if ( ! function_exists( 'acf_get_fields' ) ) {
		return $out;
	}
	$fields = acf_get_fields( $acf_group );
	if ( ! is_array( $fields ) ) {
		return $out;
	}
	foreach ( $fields as $f ) {
		if ( empty( $f['name'] ) || 'tab' === $f['type'] ) {
			continue;
		}
		$out[ $f['name'] ] = $f;
	}
	return $out;
}
/** Which group key (city/brand/keyword) matches a layout term slug, or ''. */
function dc_loader_group_for_term( $slug ) {
	foreach ( dc_loader_groups() as $key => $g ) {
		if ( $g['term'] === $slug ) {
			return $key;
		}
	}
	return '';
}
function dc_loader_page_layout_slug( $post_id ) {
	$terms = wp_get_post_terms( $post_id, 'page_layout', array( 'fields' => 'slugs' ) );
	return ( is_array( $terms ) && $terms ) ? $terms[0] : '';
}
/**
 * Build the change plan (no writes).
 * Row: name, key, status (new|changed|clear|unchanged|skipped), current, new, reason.
 */
function dc_loader_build_plan( $post_id, $group_key, $data, $skip_empty ) {
	$groups = dc_loader_groups();
	$fields = dc_loader_fields( $groups[ $group_key ]['acf_group'] );
	$plan   = array();
	foreach ( $data as $raw_name => $value ) {
		$name = sanitize_key( $raw_name );
		if ( ! isset( $fields[ $name ] ) ) {
			$plan[] = array( 'name' => $name, 'key' => '', 'status' => 'skipped', 'current' => '', 'new' => '', 'reason' => 'not in this field group' );
			continue;
		}
		$field   = $fields[ $name ];
		$type    = $field['type'];
		$current = get_field( $field['key'], $post_id, false );
		$cur_s   = is_scalar( $current ) ? (string) $current : '';
		if ( is_array( $value ) || is_object( $value ) ) {
			$plan[] = array( 'name' => $name, 'key' => $field['key'], 'status' => 'skipped', 'current' => $cur_s, 'new' => '', 'reason' => 'not a plain text/number value' );
			continue;
		}
		$value = ( null === $value ) ? '' : (string) $value;
		if ( 'image' === $type ) {
			$v = trim( $value );
			if ( '' === $v ) {
				$new = '';
			} elseif ( ! ctype_digit( $v ) || 'attachment' !== get_post_type( (int) $v ) ) {
				$plan[] = array( 'name' => $name, 'key' => $field['key'], 'status' => 'skipped', 'current' => $cur_s, 'new' => $value, 'reason' => 'image field needs a Media Library attachment ID' );
				continue;
			} else {
				$new = (string) (int) $v;
			}
		} elseif ( 'textarea' === $type ) {
			$new = sanitize_textarea_field( $value );
		} elseif ( 'text' === $type ) {
			$new = sanitize_text_field( $value );
		} else {
			$plan[] = array( 'name' => $name, 'key' => $field['key'], 'status' => 'skipped', 'current' => $cur_s, 'new' => $value, 'reason' => 'unsupported field type (' . $type . ')' );
			continue;
		}
		if ( '' === $new ) {
			if ( $skip_empty ) {
				$status = 'skipped';
				$reason = 'empty value (skip empty is on)';
			} else {
				$status = ( '' === $cur_s ) ? 'unchanged' : 'clear';
				$reason = '';
			}
		} elseif ( $new === $cur_s ) {
			$status = 'unchanged';
			$reason = '';
		} else {
			$status = ( '' === $cur_s ) ? 'new' : 'changed';
			$reason = '';
		}
		$plan[] = array( 'name' => $name, 'key' => $field['key'], 'status' => $status, 'current' => $cur_s, 'new' => $new, 'reason' => $reason );
	}
	return $plan;
}
function dc_loader_is_writable( $row ) {
	return in_array( $row['status'], array( 'new', 'changed', 'clear' ), true );
}
/** Back up current values of the fields about to change, then write. */
function dc_loader_write( $post_id, $group_key, $plan ) {
	$backup = array(
		'time'   => time(),
		'user'   => wp_get_current_user()->user_login,
		'group'  => $group_key,
		'values' => array(),
	);
	foreach ( $plan as $row ) {
		if ( dc_loader_is_writable( $row ) ) {
			$backup['values'][ $row['key'] ] = array( 'name' => $row['name'], 'value' => $row['current'] );
		}
	}
	$res = array( 'ok' => 0, 'failed' => array(), 'backed_up' => 0 );
	if ( ! $backup['values'] ) {
		return $res;
	}
	update_post_meta( $post_id, DC_LOADER_BACKUP_META, wp_slash( wp_json_encode( $backup ) ) );
	$res['backed_up'] = count( $backup['values'] );
	foreach ( $plan as $row ) {
		if ( ! dc_loader_is_writable( $row ) ) {
			continue;
		}
		if ( false !== update_field( $row['key'], $row['new'], $post_id ) ) {
			$res['ok']++;
		} else {
			$res['failed'][] = $row['name'];
		}
	}
	return $res;
}
function dc_loader_get_backup( $post_id ) {
	$raw = get_post_meta( $post_id, DC_LOADER_BACKUP_META, true );
	if ( ! $raw ) {
		return null;
	}
	$b = json_decode( $raw, true );
	return ( is_array( $b ) && ! empty( $b['values'] ) ) ? $b : null;
}
function dc_loader_trunc( $s ) {
	$s = (string) $s;
	return function_exists( 'mb_strimwidth' ) ? mb_strimwidth( $s, 0, 90, '…' ) : substr( $s, 0, 90 );
}
/**
 * Collect current ACF values for a page + field group as a flat name => value array.
 * Only includes fields the importer understands (text, textarea, image).
 * Image fields export the attachment ID (or empty string).
 */
function dc_loader_export_values( $post_id, $group_key ) {
	$groups = dc_loader_groups();
	if ( ! isset( $groups[ $group_key ] ) ) {
		return array();
	}
	$fields = dc_loader_fields( $groups[ $group_key ]['acf_group'] );
	$out    = array();
	foreach ( $fields as $name => $field ) {
		$type = $field['type'];
		if ( ! in_array( $type, array( 'text', 'textarea', 'image' ), true ) ) {
			continue; // Skip unsupported types so the exported JSON stays import-compatible.
		}
		$val = get_field( $field['key'], $post_id, false );
		if ( 'image' === $type ) {
			// Always export a plain attachment ID (or empty).
			if ( is_numeric( $val ) ) {
				$out[ $name ] = (string) (int) $val;
			} elseif ( is_array( $val ) && ! empty( $val['ID'] ) ) {
				$out[ $name ] = (string) (int) $val['ID'];
			} else {
				$out[ $name ] = '';
			}
		} else {
			// text / textarea – keep as string (null becomes empty).
			$out[ $name ] = ( null === $val || false === $val ) ? '' : (string) $val;
		}
	}
	return $out;
}
add_action( 'admin_menu', function () {
	add_management_page( 'DentCo ACF Loader v3', 'DentCo ACF Loader v3', 'manage_options', 'dentco-acf-loader', 'dc_loader_render_page' );
} );
function dc_loader_render_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'Insufficient permissions.' );
	}
	$groups     = dc_loader_groups();
	$errors     = array();
	$messages   = array();
	$plan       = null;
	$mode       = '';
	$post_id    = 0;
	$group_key  = '';
	$json_text  = '';
	$posted     = isset( $_POST['dc_action'] );
	$skip_empty = ! $posted || ! empty( $_POST['dc_skip_empty'] );
	$summary    = array();
	$export_json = '';
	$export_post_id = 0;
	$export_group_key = '';
	$acf_ready = function_exists( 'update_field' ) && function_exists( 'acf_get_fields' );
	if ( ! $acf_ready ) {
		$errors[] = 'ACF is not active. Activate Advanced Custom Fields first.';
	}
	if ( $posted && $acf_ready ) {
		check_admin_referer( 'dc_loader', 'dc_loader_nonce' );
		$action = sanitize_key( wp_unslash( $_POST['dc_action'] ) );
		if ( 'undo' === $action ) {
			$undo_id = isset( $_POST['dc_undo_post'] ) ? absint( $_POST['dc_undo_post'] ) : 0;
			$backup  = $undo_id ? dc_loader_get_backup( $undo_id ) : null;
			if ( ! $backup ) {
				$errors[] = 'No backup found for that page.';
			} else {
				$n = 0;
				foreach ( $backup['values'] as $key => $item ) {
					update_field( $key, $item['value'], $undo_id );
					$n++;
				}
				delete_post_meta( $undo_id, DC_LOADER_BACKUP_META );
				$messages[] = 'Restored ' . $n . ' field(s) on "' . get_the_title( $undo_id ) . '" (#' . $undo_id . ') to their values from before the last load.';
			}
		} elseif ( 'export' === $action ) {
			$export_post_id   = isset( $_POST['dc_export_post_id'] ) ? absint( $_POST['dc_export_post_id'] ) : 0;
			$export_group_key = isset( $_POST['dc_export_group'] ) ? sanitize_key( wp_unslash( $_POST['dc_export_group'] ) ) : '';
			$post = $export_post_id ? get_post( $export_post_id ) : null;
			if ( ! $post || 'page' !== $post->post_type ) {
				$errors[] = 'Select a valid page to export.';
			}
			if ( ! isset( $groups[ $export_group_key ] ) ) {
				$errors[] = 'Select a field group to export.';
			}
			if ( ! $errors ) {
				$values = dc_loader_export_values( $export_post_id, $export_group_key );
				$export_json = wp_json_encode( $values, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
				$messages[] = 'Exported ' . count( $values ) . ' field(s) from "' . get_the_title( $export_post_id ) . '" (#' . $export_post_id . ').';
			}
		} elseif ( 'preview' === $action || 'write' === $action ) {
			$mode      = $action;
			$post_id   = isset( $_POST['dc_post_id'] ) ? absint( $_POST['dc_post_id'] ) : 0;
			$group_key = isset( $_POST['dc_group'] ) ? sanitize_key( wp_unslash( $_POST['dc_group'] ) ) : '';
			// JSON: uploaded file wins, else textarea. Always echoed back into the textarea.
			$json_text = isset( $_POST['dc_json'] ) ? wp_unslash( $_POST['dc_json'] ) : '';
			if ( ! empty( $_FILES['dc_json_file']['tmp_name'] ) ) {
				$f = $_FILES['dc_json_file'];
				if ( ! is_uploaded_file( $f['tmp_name'] ) ) {
					$errors[] = 'Upload failed.';
				} elseif ( 'json' !== strtolower( pathinfo( $f['name'], PATHINFO_EXTENSION ) ) ) {
					$errors[] = 'Only .json files are accepted.';
				} elseif ( $f['size'] > DC_LOADER_MAX_BYTES ) {
					$errors[] = 'File is larger than 1 MB.';
				} else {
					$json_text = file_get_contents( $f['tmp_name'] );
				}
			}
			$json_text = ltrim( (string) $json_text, "\xEF\xBB\xBF" ); // Strip BOM.
			$post = $post_id ? get_post( $post_id ) : null;
			if ( ! $post || 'page' !== $post->post_type ) {
				$errors[] = 'Select a valid page.';
			}
			if ( ! isset( $groups[ $group_key ] ) ) {
				$errors[] = 'Select a field group.';
			}
			if ( '' === trim( $json_text ) ) {
				$errors[] = 'No JSON provided. Paste it or upload a .json file.';
			}
			$data = null;
			if ( ! $errors ) {
				$data = json_decode( $json_text, true );
				if ( JSON_ERROR_NONE !== json_last_error() || ! is_array( $data ) ) {
					$errors[] = 'Invalid JSON: ' . json_last_error_msg();
				}
			}
			if ( ! $errors ) {
				$layout   = dc_loader_page_layout_slug( $post_id );
				$mismatch = $layout && $layout !== $groups[ $group_key ]['term'];
				if ( $mismatch ) {
					$messages[] = 'Warning: this page has the layout "' . $layout . '" but you selected the ' . $groups[ $group_key ]['label'] . ' group.';
				} elseif ( ! $layout ) {
					$messages[] = 'Note: this page has no page layout term yet. Values will still be saved; assign the layout when you are ready.';
				}
				$plan = dc_loader_build_plan( $post_id, $group_key, $data, $skip_empty );
				foreach ( $plan as $row ) {
					$summary[ $row['status'] ] = isset( $summary[ $row['status'] ] ) ? $summary[ $row['status'] ] + 1 : 1;
				}
				if ( 'write' === $mode ) {
					if ( $mismatch && empty( $_POST['dc_override'] ) ) {
						$errors[] = 'Nothing written: layout and field group do not match. Fix the selection, or tick the override box if you are sure.';
					} else {
						$res        = dc_loader_write( $post_id, $group_key, $plan );
						$messages[] = 'Wrote ' . $res['ok'] . ' field(s). ' . $res['backed_up'] . ' previous value(s) saved for undo.';
						if ( $res['failed'] ) {
							$errors[] = 'ACF reported a failure for: ' . implode( ', ', $res['failed'] );
						}
					}
				}
			}
		}
	}
	// Page list.
	$pages = get_posts( array(
		'post_type'      => 'page',
		'post_status'    => 'any',
		'posts_per_page' => -1,
		'orderby'        => 'title',
		'order'          => 'ASC',
		'no_found_rows'  => true,
	) );
	$backups = get_posts( array(
		'post_type'      => 'page',
		'post_status'    => 'any',
		'posts_per_page' => -1,
		'meta_key'       => DC_LOADER_BACKUP_META,
		'orderby'        => 'title',
		'order'          => 'ASC',
		'no_found_rows'  => true,
	) );
	// Which tab to show: export only when an export just ran, otherwise import (default).
	$active_tab = ( $export_json || ( $posted && isset( $_POST['dc_action'] ) && 'export' === sanitize_key( wp_unslash( $_POST['dc_action'] ) ) ) ) ? 'export' : 'import';
	?>
	<div class="wrap">
		<h1>DentCo ACF Field Loader v3</h1>
		<p>Pick a page and field group, paste or upload the JSON of field values, then <strong>preview</strong> first. Only ACF field values are written. Page layout terms, Rank Math and page content are never touched. Before every write, the old values are saved so you can undo.</p>

		<nav class="nav-tab-wrapper" style="margin:16px 0 0;">
			<a href="#dc-tab-import" class="nav-tab <?php echo 'import' === $active_tab ? 'nav-tab-active' : ''; ?>" data-tab="import">Import</a>
			<a href="#dc-tab-export" class="nav-tab <?php echo 'export' === $active_tab ? 'nav-tab-active' : ''; ?>" data-tab="export">Export</a>
		</nav>

		<?php foreach ( $errors as $e ) : ?>
			<div class="notice notice-error"><p><?php echo esc_html( $e ); ?></p></div>
		<?php endforeach; ?>
		<?php foreach ( $messages as $m ) : ?>
			<div class="notice notice-info"><p><?php echo esc_html( $m ); ?></p></div>
		<?php endforeach; ?>

		<!-- ========== IMPORT TAB (default) ========== -->
		<div id="dc-tab-import" class="dc-tab-panel" style="<?php echo 'import' === $active_tab ? '' : 'display:none;'; ?>">

			<?php if ( is_array( $plan ) ) : ?>
				<div style="background:#fff;border:1px solid #c3c4c7;padding:16px;margin:16px 0;max-width:1100px;">
					<h2 style="margin-top:0;"><?php echo ( 'write' === $mode ) ? 'Write result' : 'Dry run (nothing written)'; ?> — <?php echo esc_html( get_the_title( $post_id ) ); ?> (#<?php echo (int) $post_id; ?>)</h2>
					<p>
						<?php
						$parts = array();
						foreach ( $summary as $k => $v ) {
							$parts[] = $v . ' ' . $k;
						}
						echo esc_html( implode( ' · ', $parts ) );
						?>
					</p>
					<table class="widefat striped">
						<thead><tr><th>Field</th><th>Status</th><th>Current</th><th>New</th></tr></thead>
						<tbody>
						<?php foreach ( $plan as $row ) : ?>
							<tr>
								<td><code><?php echo esc_html( $row['name'] ); ?></code></td>
								<td><?php echo esc_html( $row['status'] . ( $row['reason'] ? ': ' . $row['reason'] : '' ) ); ?></td>
								<td><?php echo esc_html( dc_loader_trunc( $row['current'] ) ); ?></td>
								<td><?php echo esc_html( dc_loader_trunc( $row['new'] ) ); ?></td>
							</tr>
						<?php endforeach; ?>
						</tbody>
					</table>
					<p>
						<a class="button" href="<?php echo esc_url( get_edit_post_link( $post_id ) ); ?>">Edit the page</a>
						<a class="button" href="<?php echo esc_url( get_permalink( $post_id ) ); ?>" target="_blank" rel="noopener">View page</a>
					</p>
				</div>
			<?php endif; ?>

			<form method="post" enctype="multipart/form-data" style="max-width:820px;background:#fff;padding:20px;border:1px solid #c3c4c7;margin-top:16px;">
				<?php wp_nonce_field( 'dc_loader', 'dc_loader_nonce' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="dc_post_id">Page</label></th>
						<td>
							<select name="dc_post_id" id="dc_post_id" style="min-width:380px;">
								<option value="">— Select a page —</option>
								<?php foreach ( $pages as $p ) :
									$layout = dc_loader_page_layout_slug( $p->ID );
									?>
									<option value="<?php echo (int) $p->ID; ?>" data-group="<?php echo esc_attr( dc_loader_group_for_term( $layout ) ); ?>" <?php selected( $post_id, $p->ID ); ?>>
										<?php echo esc_html( $p->post_title . ' (#' . $p->ID . ', ' . $p->post_status . ')' . ( $layout ? ' [' . $layout . ']' : '' ) ); ?>
									</option>
								<?php endforeach; ?>
							</select>
							<p class="description">The layout term (if any) is shown in brackets, and the field group is selected for you.</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="dc_group">Field group</label></th>
						<td>
							<select name="dc_group" id="dc_group">
								<option value="">— Select group —</option>
								<?php foreach ( $groups as $key => $g ) : ?>
									<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $group_key, $key ); ?>><?php echo esc_html( $g['label'] ); ?></option>
								<?php endforeach; ?>
							</select>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="dc_json">JSON data</label></th>
						<td>
							<textarea name="dc_json" id="dc_json" rows="12" class="large-text code" placeholder='{ "city": "Laguna Hills", "hero_subtext": "...", ... }'><?php echo esc_textarea( $json_text ); ?></textarea>
							<p class="description">Flat object. Keys are ACF field <em>names</em> (upper or lower case). Values must be plain text; image fields need a Media Library ID.</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="dc_json_file">Or upload .json</label></th>
						<td>
							<input type="file" name="dc_json_file" id="dc_json_file" accept=".json,application/json">
							<p class="description">Max 1 MB. The file replaces the pasted text and is shown in the box after you click a button, so you can preview then write without uploading twice.</p>
						</td>
					</tr>
					<tr>
						<th scope="row">Options</th>
						<td>
							<label><input type="checkbox" name="dc_skip_empty" value="1" <?php checked( $skip_empty ); ?>> Skip empty values (leave those fields as they are)</label><br>
							<span class="description">Untick to let empty values clear existing content, for example to blank old price fields.</span><br><br>
							<label><input type="checkbox" name="dc_override" value="1"> Write even if the page layout does not match the selected group</label>
						</td>
					</tr>
				</table>
				<p class="submit">
					<button type="submit" name="dc_action" value="preview" class="button button-secondary button-large">Dry run (preview only)</button>
					<button type="submit" name="dc_action" value="write" class="button button-primary button-large">Write ACF fields</button>
				</p>
			</form>

			<?php if ( $backups ) : ?>
				<h2 style="margin-top:32px;">Undo last load</h2>
				<form method="post" style="max-width:820px;background:#fff;padding:20px;border:1px solid #c3c4c7;">
					<?php wp_nonce_field( 'dc_loader', 'dc_loader_nonce' ); ?>
					<select name="dc_undo_post" style="min-width:380px;">
						<?php foreach ( $backups as $bp ) :
							$b = dc_loader_get_backup( $bp->ID );
							if ( ! $b ) {
								continue;
							}
							?>
							<option value="<?php echo (int) $bp->ID; ?>">
								<?php echo esc_html( $bp->post_title . ' (#' . $bp->ID . ') — ' . count( $b['values'] ) . ' field(s), ' . wp_date( 'M j, Y g:i a', $b['time'] ) . ' by ' . $b['user'] ); ?>
							</option>
						<?php endforeach; ?>
					</select>
					<button type="submit" name="dc_action" value="undo" class="button" onclick="return confirm('Restore the values from before the last load on this page?');">Undo</button>
					<p class="description">Only the most recent load per page is kept. Undo restores those fields to what they were before it, then removes the backup.</p>
				</form>
			<?php endif; ?>
		</div><!-- #dc-tab-import -->

		<!-- ========== EXPORT TAB ========== -->
		<div id="dc-tab-export" class="dc-tab-panel" style="<?php echo 'export' === $active_tab ? '' : 'display:none;'; ?>">

			<form method="post" style="max-width:820px;background:#fff;padding:20px;border:1px solid #c3c4c7;margin-top:16px;">
				<?php wp_nonce_field( 'dc_loader', 'dc_loader_nonce' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="dc_export_post_id">Page</label></th>
						<td>
							<select name="dc_export_post_id" id="dc_export_post_id" style="min-width:380px;">
								<option value="">— Select a page —</option>
								<?php foreach ( $pages as $p ) :
									$layout = dc_loader_page_layout_slug( $p->ID );
									?>
									<option value="<?php echo (int) $p->ID; ?>" data-group="<?php echo esc_attr( dc_loader_group_for_term( $layout ) ); ?>" <?php selected( $export_post_id, $p->ID ); ?>>
										<?php echo esc_html( $p->post_title . ' (#' . $p->ID . ', ' . $p->post_status . ')' . ( $layout ? ' [' . $layout . ']' : '' ) ); ?>
									</option>
								<?php endforeach; ?>
							</select>
							<p class="description">The layout term (if any) is shown in brackets, and the field group is selected for you.</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="dc_export_group">Field group</label></th>
						<td>
							<select name="dc_export_group" id="dc_export_group">
								<option value="">— Select group —</option>
								<?php foreach ( $groups as $key => $g ) : ?>
									<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $export_group_key, $key ); ?>><?php echo esc_html( $g['label'] ); ?></option>
								<?php endforeach; ?>
							</select>
						</td>
					</tr>
				</table>
				<p class="submit">
					<button type="submit" name="dc_action" value="export" class="button button-secondary button-large">Export JSON</button>
				</p>
			</form>

			<?php if ( $export_json ) : ?>
				<div style="background:#fff;border:1px solid #c3c4c7;padding:16px;margin:16px 0;max-width:820px;">
					<h3 style="margin-top:0;">Exported JSON — <?php echo esc_html( get_the_title( $export_post_id ) ); ?> (#<?php echo (int) $export_post_id; ?>)</h3>
					<p class="description">Copy the JSON below, or download it as a file. You can paste it straight into the import form.</p>
					<textarea id="dc_export_result" rows="16" class="large-text code" readonly style="font-family:monospace;"><?php echo esc_textarea( $export_json ); ?></textarea>
					<p style="margin-top:12px;">
						<button type="button" class="button" id="dc_copy_export">Copy to clipboard</button>
						<a class="button" id="dc_download_export" download="<?php echo esc_attr( sanitize_title( get_the_title( $export_post_id ) ) . '-acf.json' ); ?>" href="#">Download .json</a>
					</p>
				</div>
			<?php endif; ?>
		</div><!-- #dc-tab-export -->

		<script>
		(function () {
			// Tab switching
			var tabs = document.querySelectorAll('.nav-tab-wrapper .nav-tab');
			var panels = {
				import: document.getElementById('dc-tab-import'),
				export: document.getElementById('dc-tab-export')
			};
			tabs.forEach(function (tab) {
				tab.addEventListener('click', function (e) {
					e.preventDefault();
					var name = tab.getAttribute('data-tab');
					tabs.forEach(function (t) { t.classList.remove('nav-tab-active'); });
					tab.classList.add('nav-tab-active');
					Object.keys(panels).forEach(function (k) {
						if (panels[k]) {
							panels[k].style.display = (k === name) ? '' : 'none';
						}
					});
				});
			});

			// Auto-select field group for import form
			var p = document.getElementById('dc_post_id'), g = document.getElementById('dc_group');
			if (p && g) {
				p.addEventListener('change', function () {
					var o = p.options[p.selectedIndex], v = o ? o.getAttribute('data-group') : '';
					if (v) { g.value = v; }
				});
			}
			// Auto-select field group for export form
			var ep = document.getElementById('dc_export_post_id'), eg = document.getElementById('dc_export_group');
			if (ep && eg) {
				ep.addEventListener('change', function () {
					var o = ep.options[ep.selectedIndex], v = o ? o.getAttribute('data-group') : '';
					if (v) { eg.value = v; }
				});
			}

			// Copy + download for export result
			var ta = document.getElementById('dc_export_result');
			var btn = document.getElementById('dc_copy_export');
			var dl  = document.getElementById('dc_download_export');
			if (btn && ta) {
				btn.addEventListener('click', function () {
					ta.select();
					document.execCommand('copy');
					btn.textContent = 'Copied!';
					setTimeout(function () { btn.textContent = 'Copy to clipboard'; }, 1500);
				});
			}
			if (dl && ta) {
				dl.addEventListener('click', function (e) {
					e.preventDefault();
					var blob = new Blob([ta.value], { type: 'application/json' });
					var url  = URL.createObjectURL(blob);
					var a    = document.createElement('a');
					a.href   = url;
					a.download = dl.getAttribute('download') || 'acf-export.json';
					document.body.appendChild(a);
					a.click();
					document.body.removeChild(a);
					URL.revokeObjectURL(url);
				});
			}
		})();
		</script>
	</div>
	<?php
}