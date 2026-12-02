/**
 * Shared bet-history loader for Drop freebitco games (15-day window, server pages).
 * FreeBitco-style: DATE: DD/MM/YYYY groups + expand BB/BA/BAB/BAA strip.
 *
 * Usage:
 *   var h = DropBetHistory.create({ game: 'Mines', perPage: 10, filter: fn });
 *   h.load(); // replace
 *   h.prepend(row);
 *   DropBetHistory.appendGroupedRows($rows, pageRows, { headHtml: '...', renderRow: fn });
 */
(function (window, $) {
	'use strict';

	function csrfPayload(base) {
		var csrf = (document.cookie.match(/(?:^|;\s*)csrf_cookie_name=([a-zA-Z0-9]+)/) || [])[1]
			|| (typeof CSRF_HASH !== 'undefined' ? CSRF_HASH : '');
		var payload = base;
		if (typeof CSRF_NAME !== 'undefined' && csrf) {
			payload += '&' + CSRF_NAME + '=' + encodeURIComponent(csrf);
		}
		return payload;
	}

	function pad2(n) {
		n = parseInt(n, 10) || 0;
		return (n < 10 ? '0' : '') + n;
	}

	function escapeHtml(value) {
		return $('<div>').text(value == null ? '' : String(value)).html();
	}

	function todayKey() {
		var d = new Date();
		return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
	}

	function todayLabel() {
		var d = new Date();
		return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
	}

	/** Y-m-d → DD/MM/YYYY */
	function labelFromKey(key) {
		key = String(key || '');
		var m = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
		if (m) {
			return m[3] + '/' + m[2] + '/' + m[1];
		}
		return key || todayLabel();
	}

	function rowDateKey(row) {
		row = row || {};
		if (row.date_key) {
			return String(row.date_key);
		}
		var ts = parseInt(row.date_ts, 10);
		if (ts > 0) {
			var d = new Date(ts * 1000);
			if (!isNaN(d.getTime())) {
				return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
			}
		}
		var raw = row.date != null ? String(row.date) : '';
		if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
			return raw.slice(0, 10);
		}
		return todayKey();
	}

	function rowDateLabel(row) {
		row = row || {};
		if (row.date_label) {
			return String(row.date_label);
		}
		return labelFromKey(rowDateKey(row));
	}

	function rowTimeDisplay(row) {
		row = row || {};
		if (row.time) {
			return String(row.time);
		}
		var raw = row.date != null ? String(row.date) : '';
		if (/^\d{2}:\d{2}:\d{2}$/.test(raw)) {
			return raw;
		}
		var ts = parseInt(row.date_ts, 10);
		if (ts > 0) {
			var d = new Date(ts * 1000);
			if (!isNaN(d.getTime())) {
				return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
			}
		}
		return raw;
	}

	function create(opts) {
		opts = opts || {};
		var state = {
			betHistory: [],
			historyPage: 0,
			serverPage: 1,
			hasMore: false,
			loading: false,
			perPage: opts.perPage || 10,
			game: opts.game || '',
			filter: typeof opts.filter === 'function' ? opts.filter : null,
			onRender: typeof opts.onRender === 'function' ? opts.onRender : null
		};

		function filteredRows() {
			if (!state.filter) {
				return state.betHistory.slice();
			}
			var out = [];
			for (var i = 0; i < state.betHistory.length; i++) {
				if (state.filter(state.betHistory[i])) {
					out.push(state.betHistory[i]);
				}
			}
			return out;
		}

		function render() {
			if (state.onRender) {
				state.onRender(filteredRows(), state);
			}
		}

		function load(options) {
			options = options || {};
			var page = options.page || 1;
			var append = !!options.append;
			if (state.loading) {
				return;
			}
			state.loading = true;
			var payload = 'data=my_bet_data&page=' + encodeURIComponent(page);
			if (state.game) {
				payload += '&game=' + encodeURIComponent(state.game);
			}
			$.ajax({
				url: (typeof BASE_URL !== 'undefined' ? BASE_URL : '/') + 'load.php',
				type: 'POST',
				data: csrfPayload(payload),
				success: function (out) {
					var obj;
					try { obj = JSON.parse(out); } catch (e) { obj = null; }
					state.loading = false;
					if (obj && obj.ret == 1 && obj.my_bet_data) {
						var rows = obj.my_bet_data;
						if (!Array.isArray(rows)) {
							rows = [];
						}
						if (append) {
							state.betHistory = state.betHistory.concat(rows);
						} else {
							state.betHistory = rows;
							state.historyPage = 0;
						}
						state.serverPage = parseInt(obj.page, 10) || page;
						state.hasMore = !!obj.has_more;
						if (append) {
							state.historyPage++;
						}
					}
					render();
				},
				error: function () {
					state.loading = false;
					render();
				}
			});
		}

		function canShowOlder(rows) {
			rows = rows || filteredRows();
			if ((state.historyPage + 1) * state.perPage < rows.length) {
				return true;
			}
			return !!state.hasMore;
		}

		function goNewer() {
			if (state.historyPage > 0) {
				state.historyPage--;
				render();
			}
		}

		function goOlder() {
			var rows = filteredRows();
			if ((state.historyPage + 1) * state.perPage < rows.length) {
				state.historyPage++;
				render();
				return;
			}
			if (state.hasMore && !state.loading) {
				load({ page: state.serverPage + 1, append: true });
			}
		}

		function prepend(row) {
			if (!row) {
				return;
			}
			if (!row.date_key) {
				row.date_key = todayKey();
			}
			if (!row.date_label) {
				row.date_label = todayLabel();
			}
			if (!row.time && row.date && /^\d{2}:\d{2}:\d{2}$/.test(String(row.date))) {
				row.time = String(row.date);
			}
			if (!row.date_ts) {
				row.date_ts = Math.floor(Date.now() / 1000);
			}
			state.betHistory.unshift(row);
			if (state.historyPage === 0) {
				render();
			}
		}

		return {
			state: state,
			filteredRows: filteredRows,
			load: load,
			render: render,
			goNewer: goNewer,
			goOlder: goOlder,
			canShowOlder: canShowOlder,
			prepend: prepend,
			setRender: function (fn) { state.onRender = fn; }
		};
	}

	/** Expand icon cell (not verify). */
	function expandToggleHtml() {
		return '<span class="bh_cell bh_expand_cell">' +
			'<a href="javascript:void(0);" class="bh-expand" title="Show balance before / after" aria-expanded="false">' +
			'<i class="fa fa-arrows-alt" aria-hidden="true"></i></a></span>';
	}

	function balCell(label, title, value) {
		return '<div class="bh-bal-cell">' +
			'<span class="bh-balance-label">' + escapeHtml(label) + '</span>' +
			'<a href="javascript:void(0);" class="bh-tip" tabindex="0" aria-label="' + escapeHtml(title) + '">' +
			'<i class="fa fa-info-circle" aria-hidden="true"></i>' +
			'<span class="bh-tip-bubble">' + escapeHtml(title) + '</span>' +
			'</a>' +
			'<span class="bh-bal-value">' + escapeHtml(value) + '</span>' +
			'</div>';
	}

	/**
	 * Detail row: FreeBitco-style BB / BA / BAB / BAA (4 equal cells, light green).
	 */
	function expandDetailHtml(row) {
		row = row || {};
		var before = row.balance_before_display ? String(row.balance_before_display) : '—';
		var after = row.balance_after_display ? String(row.balance_after_display) : '—';
		var bab = row.bonus_balance_before_display ? String(row.bonus_balance_before_display) : '0.00000000';
		var baa = row.bonus_balance_after_display ? String(row.bonus_balance_after_display) : '0.00000000';
		return '<div class="bh-balance-detail" aria-hidden="true">' +
			balCell('BB', 'Account Balance Before Bet', before) +
			balCell('BA', 'Account Balance After Bet', after) +
			balCell('BAB', 'Bonus Account Balance Before Bet', bab) +
			balCell('BAA', 'Bonus Account Balance After Bet', baa) +
			'</div>';
	}

	/** Wrap main row HTML + detail into one entry. */
	function wrapEntryHtml(rowHtml, row) {
		return '<div class="bh-entry">' + rowHtml + expandDetailHtml(row) + '</div>';
	}

	/**
	 * Append page rows with FreeBitco DATE: DD/MM/YYYY separators (+ optional column head per day).
	 * opts: { headHtml: string, renderRow: function(row) -> main row HTML (without wrap) }
	 */
	function appendGroupedRows($rows, pageRows, opts) {
		opts = opts || {};
		var headHtml = opts.headHtml || '';
		var renderRow = typeof opts.renderRow === 'function' ? opts.renderRow : null;
		if (!$rows || !$rows.length || !renderRow) {
			return;
		}
		pageRows = pageRows || [];
		var lastKey = null;
		for (var i = 0; i < pageRows.length; i++) {
			var r = pageRows[i];
			var key = rowDateKey(r);
			if (key !== lastKey) {
				$rows.append('<div class="drop-bh-date">DATE: ' + escapeHtml(rowDateLabel(r)) + '</div>');
				if (headHtml) {
					$rows.append(headHtml);
				}
				lastKey = key;
			}
			$rows.append(wrapEntryHtml(renderRow(r), r));
		}
	}

	/** Count unique DATE keys in rows (for FreeBitco HIDE/SHOW when multi-day). */
	function countDateKeys(rows) {
		rows = rows || [];
		var seen = {};
		var n = 0;
		for (var i = 0; i < rows.length; i++) {
			var k = rowDateKey(rows[i]);
			if (!seen[k]) {
				seen[k] = 1;
				n++;
			}
		}
		return n;
	}

	/**
	 * Show HIDE/SHOW link when history spans 2+ days; otherwise hide link and keep table visible.
	 * opts: { $toggleWrap, $target, rows, minDays }
	 */
	function syncHideShowToggle(opts) {
		opts = opts || {};
		var $wrap = opts.$toggleWrap;
		var $target = opts.$target;
		if (!$wrap || !$wrap.length || !$target || !$target.length) {
			return;
		}
		var minDays = opts.minDays != null ? opts.minDays : 2;
		var days = countDateKeys(opts.rows || []);
		if (days >= minDays) {
			$wrap.show();
		} else {
			$wrap.hide();
			$target.show();
		}
	}

	/** Bind click once: toggle history table (FreeBitco HIDE/SHOW ROLL HISTORY). */
	function bindHideShowToggle($link, $target) {
		if (!$link || !$link.length || !$target || !$target.length) {
			return;
		}
		var el = $link.get(0);
		if (el._dropBhHideBound) {
			return;
		}
		el._dropBhHideBound = true;
		$link.on('click', function (e) {
			e.preventDefault();
			$target.toggle();
		});
	}

	/** Delegated expand toggle on a history rows container (safe to call multiple times). */
	function bindExpand($root) {
		if (!$root || !$root.length) {
			return;
		}
		var el = $root.get(0);
		if (el._dropBhExpandBound) {
			return;
		}
		el._dropBhExpandBound = true;
		$root.on('click', '.bh-expand', function (e) {
			e.preventDefault();
			e.stopPropagation();
			var $entry = $(this).closest('.bh-entry');
			if (!$entry.length) {
				return;
			}
			var $detail = $entry.children('.bh-balance-detail');
			var $icon = $(this).find('i');
			var open = !$detail.hasClass('is-open');
			$detail.toggleClass('is-open', open).attr('aria-hidden', open ? 'false' : 'true');
			if (open) {
				$detail.css('display', 'grid');
			} else {
				$detail.css('display', 'none');
				$detail.find('.bh-tip.is-open').removeClass('is-open');
			}
			$(this).attr('aria-expanded', open ? 'true' : 'false');
			$icon.toggleClass('fa-arrows-alt', !open).toggleClass('fa-arrow-up', open);
		});
		// Yellow tip on info icon (click/tap — FreeBitco-style, matches drop tooltip colors)
		$root.on('click', '.bh-tip', function (e) {
			e.preventDefault();
			e.stopPropagation();
			var $tip = $(this);
			var $scroll = $root.closest('.drop-bh-scroll');
			var wasOpen = $tip.hasClass('is-open');
			$root.find('.bh-tip.is-open').removeClass('is-open');
			if ($scroll.length) {
				$scroll.data('dropBhOverflow', $scroll.css('overflow'));
			}
			if (!wasOpen) {
				$tip.addClass('is-open');
				if ($scroll.length) {
					$scroll.css('overflow', 'visible');
				}
			} else if ($scroll.length) {
				$scroll.css('overflow', $scroll.data('dropBhOverflow') || '');
			}
		});
		$(document).off('click.dropBhTip').on('click.dropBhTip', function () {
			var $open = $('.drop-bh-rows .bh-tip.is-open');
			if (!$open.length) return;
			$open.removeClass('is-open');
			$('.drop-bh-scroll').each(function () {
				var $s = $(this);
				var prev = $s.data('dropBhOverflow');
				if (prev != null) {
					$s.css('overflow', prev);
				}
			});
		});
	}

	window.DropBetHistory = {
		create: create,
		csrfPayload: csrfPayload,
		escapeHtml: escapeHtml,
		todayKey: todayKey,
		todayLabel: todayLabel,
		rowDateKey: rowDateKey,
		rowDateLabel: rowDateLabel,
		rowTimeDisplay: rowTimeDisplay,
		countDateKeys: countDateKeys,
		syncHideShowToggle: syncHideShowToggle,
		bindHideShowToggle: bindHideShowToggle,
		expandToggleHtml: expandToggleHtml,
		expandDetailHtml: expandDetailHtml,
		wrapEntryHtml: wrapEntryHtml,
		appendGroupedRows: appendGroupedRows,
		bindExpand: bindExpand
	};
})(window, jQuery);
