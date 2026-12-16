// The last stop repeats the first so the thin film can wrap without a seam.
export const daylight = ['#583ba9', '#508df2', '#55ead6', '#b7dec3', '#ffb269', '#ec6b84', '#583ba9'];
const spectra: Record<string, string[]> = {
	plancheck: ['#273895', '#3166ff', '#65bcff', '#cffbff', '#84dcf9', '#6672e9', '#273895'],
	toolmac: ['#703451', '#e04c28', '#ff912e', '#ffdf9b', '#ffae61', '#cf5939', '#703451'],
	'ai-training': ['#653db3', '#9576f5', '#d3acff', '#ffe1be', '#ff9c52', '#f66d4c', '#653db3'],
	'leaflet-to-feed': ['#7a1f3d', '#c4202e', '#f2603c', '#ffe9a8', '#ffd75e', '#ee7a3a', '#7a1f3d'],
	'ascii-image-generator': ['#6047ba', '#777af2', '#53f5cc', '#b5ffea', '#c7b9ff', '#ac6ef6', '#6047ba']
};

export function spectrum(project: string) {
	return spectra[project] ?? daylight;
}
