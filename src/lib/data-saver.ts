type Connection = { saveData?: boolean };

/** True when the visitor has asked the browser or the system to use less data. */
export function savesData() {
	const { connection } = navigator as Navigator & { connection?: Connection };
	return connection?.saveData === true || matchMedia('(prefers-reduced-data: reduce)').matches;
}
