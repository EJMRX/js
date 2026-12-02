(function () {
	'use strict';

	var region;
	var timer;
	var duration = 6500;

	window.DropShowToast = function (message, type) {
		if (!message) return;
		var icons = { success: '✓', error: '!', warning: '!', info: 'i' };
		if (!Object.prototype.hasOwnProperty.call(icons, type)) type = 'success';
		if (!region) {
			region = document.createElement('div');
			region.className = 'drop-toast-region';
			region.setAttribute('role', 'status');
			region.setAttribute('aria-atomic', 'true');
			document.body.appendChild(region);
		}

		clearTimeout(timer);
		var toast = document.createElement('div');
		toast.className = 'drop-card drop-toast drop-toast--' + type;
		toast.style.setProperty('--drop-toast-duration', duration + 'ms');

		var mark = document.createElement('span');
		mark.className = 'drop-toast-mark';
		mark.setAttribute('aria-hidden', 'true');
		mark.textContent = icons[type];

		var text = document.createElement('span');
		text.textContent = message;

		var close = document.createElement('button');
		close.type = 'button';
		close.className = 'drop-toast-close';
		close.setAttribute('aria-label', typeof window.dl === 'function' ? window.dl('common.close', 'Close') : 'Close');
		close.textContent = '×';

		var progress = document.createElement('span');
		progress.className = 'drop-toast-progress';
		progress.setAttribute('aria-hidden', 'true');

		function dismiss() {
			if (toast.parentNode !== region) return;
			clearTimeout(timer);
			toast.remove();
		}

		close.addEventListener('click', dismiss);
		toast.append(mark, text, close, progress);
		region.replaceChildren(toast);
		timer = setTimeout(dismiss, duration);
	};
})();
