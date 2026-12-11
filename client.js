window.__ModuleLoader__.load({
	id: "dsh-memory-warden",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		let react = require("react");
		let jsxRuntime = require("react/jsx-runtime");

		const STYLES = `
/* The shipped ContextMeter is a sibling of the composer.dock slot (a direct
   child <span> of [data-composer-dock] holding a button whose aria-label is
   "上下文已用 …" / "… of context used"). It is not a slot entry, so the only
   way to replace its integer reading is to hide it while this plugin renders
   its own precise reading. */
[data-composer-dock] > span:has(button[aria-label^="上下文已用"]),
[data-composer-dock] > span:has(button[aria-label$="of context used"]) {
  display: none !important;
}
.mk-ctx-entry {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  font-size: var(--dsh-content-font-size-secondary, 13px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
  padding: 1px 10px 1px 6px;
  flex: none;
}
`;

		function installStyles() {
			const style = document.createElement("style");
			style.dataset.plugin = "dsh-memory-warden";
			style.textContent = STYLES;
			document.head.appendChild(style);
			return () => { style.remove(); };
		}

		/** Precise context-occupancy percentage with color thresholds:
		 *  <40% grey, >=40% orange, >=46% red (matches the keeper's compaction line). */
		function PreciseContextEntry(props) {
			const useProjection = props.useProjection;
			const pressure = typeof useProjection === "function" ? useProjection("contextPressure") : undefined;
			const used = pressure == null ? undefined : (pressure.projectedTokens ?? pressure.pressureTokens);
			const win = pressure == null ? undefined : pressure.contextWindow;
			if (used == null || !win) return null;
			const pct = Math.min(100, (used / win) * 100);
			const color = pct >= 46 ? "#ef4444" : pct >= 40 ? "#f59e0b" : "var(--dsw-alias-label-tertiary, #9aa0aa)";
			return jsxRuntime.jsx("span", {
				className: "mk-ctx-entry",
				style: { color },
				title: used.toLocaleString() + " / " + win.toLocaleString() + " tokens",
				children: pct.toFixed(3) + "%"
			});
		}

		function apply(ctx) {
			ctx.effect(installStyles, "dsh-memory-warden: styles");
			ctx.slots.inject("conversation.composer.dock", () =>
				ctx.slots.register({
					name: "conversation.composer.dock",
					id: "memory-keeper-ctx",
					order: 1000
				}, PreciseContextEntry)
			);
		}

		exports.apply = apply;
		exports.inject = ["slots"];
		return module.exports;
	}
});
