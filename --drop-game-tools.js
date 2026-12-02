/* Game presentation. Settlement notifications arrive after each game's reveal. */
(function () {
	'use strict';
	const sessions = new WeakMap();
	const phone = window.matchMedia('(max-width: 768px)');
	function session(board) {
		if (!sessions.has(board)) {
			sessions.set(board, { net: 0, wager: 0, wins: 0, losses: 0, pushes: 0, rounds: 0, points: [0], lastId: 0 });
		}
		return sessions.get(board);
	}

	function drawStats(tools, state) {
		const decimals = Number(tools.dataset.decimals);
		const factor = 10 ** decimals;
		for (const field of tools.querySelectorAll('[data-stat]')) {
			const key = field.dataset.stat;
			const value = state[key];
			if (key === 'net') field.dataset.sign = value > 0 ? 'gain' : value < 0 ? 'loss' : 'even';
			field.textContent = key === 'wager' || key === 'net' ? (value / factor).toFixed(decimals) : String(value);
		}
		tools.querySelector('[data-round-label]').textContent = state.rounds === 1 ? 'round' : 'rounds';
		tools.querySelector('.drop-stats-empty').hidden = state.rounds > 0;
		tools.querySelector('.drop-stat-trend').hidden = !state.rounds;
		const chart = tools.querySelector('.drop-profit-chart');
		chart.dataset.sign = Math.sign(state.net);
		if (!state.rounds) return;
		const lo = Math.min(0, ...state.points), hi = Math.max(0, ...state.points);
		const y = value => hi === lo ? 30 : 55 - 50 * (value - lo) / (hi - lo);
		const baseline = chart.querySelector('line');
		baseline.setAttribute('y1', y(0));
		baseline.setAttribute('y2', y(0));
		chart.querySelector('polyline').setAttribute('points', state.points.map((v, i) => (2 + 296 * i / (state.points.length - 1)) + ',' + y(v)).join(' '));
	}

	function displayResult(board, outcome, multiple, amount) {
		const stage = board.querySelector('.drop-board-surface');
		const previous = stage.querySelector('.drop-round-result');
		if (previous) previous.remove();
		const card = document.createElement('div');
		card.setAttribute('role', 'status');
		card.className = 'drop-round-result';
		card.dataset.outcome = outcome;
		for (const [tag, text] of [['small', outcome], ['strong', multiple.toFixed(2) + '×'], ['span', amount]]) {
			const item = document.createElement(tag);
			item.textContent = text;
			card.append(item);
		}
		stage.append(card);
		window.setTimeout(() => card.remove(), 1800);
	}

	function coinUnits(text, factor) {
		const plain = String(text ?? '').replace(/<[^>]*>/g, '').replace(/,/g, '').trim();
		return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(plain) ? Math.round(Number(plain) * factor) : NaN;
	}

	// The rail describes the base game return. Jackpot P/L stays in the settlement card and stats.
	const railLimit = 12;
	function resultRail(board) {
		const stage = board.querySelector('.drop-board-surface');
		let rail = stage.querySelector('.drop-recent-rounds');
		if (!rail) {
			rail = document.createElement('div');
			rail.className = 'drop-recent-rounds';
			rail.setAttribute('role', 'group');
			rail.setAttribute('aria-label', 'Recent returns, latest on the right');
			const track = document.createElement('div');
			track.className = 'drop-recent-track';
			rail.append(track);
			stage.prepend(rail);
		}
		return rail.firstElementChild;
	}

	function resultChip(row) {
		const stake = coinUnits(row.bet_amount, 100000000), profit = coinUnits(row.profit, 100000000);
		if (!Number.isSafeInteger(stake) || !Number.isSafeInteger(profit) || stake <= 0) return null;
		const chip = document.createElement('span');
		const result = profit > 0 ? 'Win' : profit < 0 ? 'Loss' : 'Push';
		chip.dataset.outcome = result;
		chip.dataset.round = String(row.game_id);
		chip.textContent = Math.max(0, 1 + profit / stake).toFixed(2) + '×';
		chip.title = result + ' · ' + chip.textContent;
		chip.setAttribute('aria-label', chip.title);
		return chip;
	}

	function seedResults(board, rows) {
		if (!board || !rows.length) return;
		const track = resultRail(board);
		// History refreshes and pagination must never replay an animation or replace a newer settlement.
		const existing = new Set(Array.from(track.children, chip => Number(chip.dataset.round)));
		for (const row of rows.slice(0, railLimit)) {
			const id = Number(row.game_id);
			if (!Number.isSafeInteger(id) || id <= 0 || existing.has(id)) continue;
			const chip = resultChip(row);
			if (!chip) continue;
			const next = Array.from(track.children).find(item => Number(item.dataset.round) > id);
			track.insertBefore(chip, next || null);
			existing.add(id);
		}
		while (track.children.length > railLimit) track.firstElementChild.remove();
	}
	window.DropGameTools = { seedResults };

	function appendResult(board, row) {
		const track = resultRail(board);
		const chip = resultChip(row);
		if (!chip || Array.from(track.children).some(item => item.dataset.round === chip.dataset.round)) return;
		track.append(chip);
		if (track.children.length > railLimit) track.firstElementChild.remove();
		if (track.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			for (const running of track.getAnimations()) running.cancel();
			const shift = chip.offsetWidth + parseFloat(getComputedStyle(track).columnGap);
			track.animate([{ transform: 'translateX(' + shift + 'px)' }, { transform: 'translateX(0)' }], { duration: 240, easing: 'ease-out' });
		}
	}

	document.addEventListener('drop:round-settled', event => {
		const board = event.target.closest('.drop-settings-layout');
		const tools = board && board.querySelector('.drop-game-tools');
		const row = event.detail.bet_data;
		if (!tools || !row) return;
		if (row.wager_progress && window.DropUpdateWagerProgress) {
			window.DropUpdateWagerProgress(row.wager_progress);
		}
		if (row.wp_faucet && window.DropUpdateStatsWp) window.DropUpdateStatsWp(row.wp_faucet);
		const decimals = Number(tools.dataset.decimals), factor = 10 ** decimals;
		const wager = coinUnits(row.bet_amount, factor) + Number(event.detail.jackpot_cost || 0);
		const net = event.detail.win_amount == null ? coinUnits(row.profit, factor) : Number(event.detail.win_amount);
		if (!Number.isSafeInteger(wager) || wager <= 0 || !Number.isSafeInteger(net)) return;
		const state = session(board), id = Number(row.game_id);
		if (id && state.lastId === id) return;
		if (!row.wp_faucet && window.DropBumpStatsWp && Number.isSafeInteger(wager) && wager > 0) window.DropBumpStatsWp(wager);
		const outcome = net > 0 ? 'Win' : net < 0 ? 'Loss' : 'Push';
		state.lastId = id;
		state[outcome === 'Win' ? 'wins' : outcome === 'Loss' ? 'losses' : 'pushes']++;
		state.rounds++;
		state.net += net;
		state.wager += wager;
		state.points.push(state.net);
		if (state.points.length > 60) state.points.shift();
		if (!tools.querySelector('[data-pane=stats]').hidden) drawStats(tools, state);
		if (Number.isSafeInteger(id) && id > 0) {
			const link = tools.querySelector('.drop-last-verify');
			const url = new URL(tools.querySelector('.drop-verify-link').href);
			url.searchParams.set('game_id', id);
			link.href = url.href;
			link.hidden = false;
		}
		appendResult(board, row);
		if (!event.detail.auto && !board.classList.contains('drop-mode-auto') && board.getClientRects().length) {
			const signed = (net > 0 ? '+' : '') + (net / factor).toFixed(decimals);
			displayResult(board, outcome, Math.max(0, 1 + net / wager), signed + ' ' + tools.dataset.token);
		}
	});

	// Move the original controls so input values, keyboard focus order and bet handlers stay together.
	function arrangeBoard(board) {
		const tools = board.querySelector('.drop-game-tools');
		if (!tools) return;
		resultRail(board);
		const grid = board.querySelector('.drop-game-grid');
		const mode = grid.querySelector('.manual_auto_bet_button_container');
		const stage = grid.querySelector('.drop-board-surface');
		if (mode && phone.matches && stage.nextElementSibling !== mode) stage.after(mode);
		if (mode && !phone.matches && mode.parentNode !== grid) grid.prepend(mode);
	}

	function arrangeBoards() {
		document.querySelectorAll('.drop-settings-layout').forEach(arrangeBoard);
	}
	arrangeBoards();
	phone.addEventListener('change', arrangeBoards);
	document.addEventListener('drop:board-mounted', event => arrangeBoard(event.target));

	function closeStats(tools) {
		const pane = tools.querySelector('[data-pane=stats]');
		const returnFocus = pane.contains(document.activeElement);
		pane.hidden = true;
		const toggle = tools.querySelector('[data-tool=stats]');
		toggle.setAttribute('aria-expanded', 'false');
		if (returnFocus) toggle.focus({ preventScroll: true });
	}

	document.addEventListener('keydown', event => {
		if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog:modal')) return;
		const pane = document.querySelector('.drop-tab-active [data-pane=stats]:not([hidden])');
		if (pane) closeStats(pane.closest('.drop-game-tools'));
	});
	document.addEventListener('click', event => {
		const close = event.target.closest('.drop-stats-close');
		if (close) {
			closeStats(close.closest('.drop-game-tools'));
			return;
		}
		const selection = event.target.closest('dialog [data-multiply-tab]');
		if (selection) selection.closest('dialog').close();

		const button = event.target.closest('.drop-game-tools [data-tool]');
		if (!button) return;
		const tools = button.closest('.drop-game-tools');
		const dialog = tools.querySelector('dialog');
		const tool = button.dataset.tool;
		if (tool === 'stats') {
			const pane = tools.querySelector('[data-pane=stats]');
			pane.hidden = !pane.hidden;
			button.setAttribute('aria-expanded', String(!pane.hidden));
			if (!pane.hidden) {
				drawStats(tools, session(tools.closest('.drop-settings-layout')));
				if (phone.matches) pane.parentElement.scrollIntoView({ block: 'nearest' });
			}
			return;
		}
		for (const pane of dialog.querySelectorAll('[data-pane]')) pane.hidden = pane.dataset.pane !== tool;
		if (tool === 'games') {
			const pane = dialog.querySelector('[data-pane=games]');
			const navigation = tools.closest('.page_tabs').querySelector(':scope > .drop-multiply-submenu');
			const menu = navigation.cloneNode(true);
			for (const choice of menu.querySelectorAll('[data-multiply-tab]')) {
				const key = choice.dataset.multiplyTab;
				const cover = document.createElement('img');
				cover.alt = '';
				cover.width = cover.height = 28;
				cover.src = new URL((key === 'double_your_btc' ? 'dice' : key) + '.svg', tools.querySelector('.drop-tool-cover').src);
				choice.prepend(cover);
			}
			pane.replaceChildren(menu);
			pane.querySelector('.active')?.setAttribute('aria-current', 'page');
		}
		dialog.querySelector('h2').textContent = tool === 'games' ? 'Switch game' : button.getAttribute('aria-label');
		dialog.showModal();
	});
})();
