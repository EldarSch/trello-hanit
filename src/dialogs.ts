// Browser dialogs are blocked inside some embeds (e.g. the demo preview), so route them through here.
const DEMO = import.meta.env.VITE_DEMO === 'true';
export const ask = (msg: string) => (DEMO ? true : window.confirm(msg));
export const notify = (msg: string) => (DEMO ? console.warn(msg) : window.alert(msg));
