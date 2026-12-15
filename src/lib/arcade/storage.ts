// A damaged record can be replaced on the next save. Storage access errors still reach the caller.
export function decodeSave(text: string | null): unknown {
	if (text === null) return undefined;
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}
