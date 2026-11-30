/** Where each visible editor line is drawn, so an overlay can line up with the real text. */
export type EditorSnapshot = {
	contentLeft: number;
	lineHeight: number;
	fontFamily: string;
	fontSize: number;
	letterSpacing: number;
	lines: { top: number; text: string }[];
};

export type EditorApi = { snapshot: () => EditorSnapshot };
