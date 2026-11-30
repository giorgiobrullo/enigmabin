<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import * as monaco from 'monaco-editor';
	import { cn } from '#lib/utils.js';
	import type { EditorApi, EditorSnapshot } from './types.ts';

	// We only need the editor worker for basic functionality
	import editorWorker from 'monaco-editor/editor/editor.worker?worker';

	let {
		value = $bindable(''),
		language = $bindable('javascript'),
		class: className = '',
		readOnly = false,
		automaticLayout = true,
		placeholder = undefined,
		onready = undefined
	}: {
		value?: string;
		language?: string;
		class?: string;
		readOnly?: boolean;
		automaticLayout?: boolean;
		placeholder?: string;
		onready?: (api: EditorApi) => void;
	} = $props();

	let editorElement: HTMLElement;
	let editor: monaco.editor.IStandaloneCodeEditor;
	let observer: MutationObserver;

	// Themes built from the site's palette (src/app.css) so the editor reads as part of
	// the page instead of a grey box. Token colours are inherited from Monaco's defaults.
	let themesDefined = false;
	function defineThemes() {
		if (themesDefined) return;
		themesDefined = true;
		monaco.editor.defineTheme('enigma-dark', {
			base: 'vs-dark',
			inherit: true,
			rules: [],
			colors: {
				'editor.background': '#131720', // --card
				'editor.foreground': '#e7ebef', // --foreground
				'editorLineNumber.foreground': '#4a5568',
				'editorLineNumber.activeForeground': '#7b899d', // --muted-foreground
				'editor.lineHighlightBackground': '#1d212b80', // --muted, translucent
				'editor.lineHighlightBorder': '#00000000',
				'editorCursor.foreground': '#3399ff', // --primary
				'editor.selectionBackground': '#3399ff40',
				'editor.inactiveSelectionBackground': '#3399ff24',
				'editorIndentGuide.background1': '#272b35', // --border
				'editorWhitespace.foreground': '#272b35',
				'editorGutter.background': '#131720',
				'editorWidget.background': '#131720',
				'editorWidget.border': '#272b35',
				'scrollbarSlider.background': '#7b899d33',
				'scrollbarSlider.hoverBackground': '#7b899d55',
				'scrollbarSlider.activeBackground': '#7b899d77'
			}
		});
		monaco.editor.defineTheme('enigma-light', {
			base: 'vs',
			inherit: true,
			rules: [],
			colors: {
				'editor.background': '#ffffff',
				'editor.foreground': '#14181f',
				'editorLineNumber.foreground': '#b4bac6',
				'editorLineNumber.activeForeground': '#676f7e',
				'editor.lineHighlightBackground': '#f3f4f6b3',
				'editor.lineHighlightBorder': '#00000000',
				'editorCursor.foreground': '#2662d9',
				'editor.selectionBackground': '#2662d930',
				'editor.inactiveSelectionBackground': '#2662d91c',
				'editorIndentGuide.background1': '#e2e4e9',
				'editorWhitespace.foreground': '#e2e4e9',
				'editorGutter.background': '#ffffff',
				'scrollbarSlider.background': '#676f7e26',
				'scrollbarSlider.hoverBackground': '#676f7e40',
				'scrollbarSlider.activeBackground': '#676f7e59'
			}
		});
	}

	function getTheme(): 'enigma-light' | 'enigma-dark' {
		return document.documentElement.classList.contains('dark') ? 'enigma-dark' : 'enigma-light';
	}

	function snapshot(): EditorSnapshot {
		const font = editor.getOption(monaco.editor.EditorOption.fontInfo);
		const layout = editor.getLayoutInfo();
		const model = editor.getModel();
		const scrollTop = editor.getScrollTop();
		const lines: { top: number; text: string }[] = [];
		for (const range of editor.getVisibleRanges()) {
			for (let n = range.startLineNumber; n <= range.endLineNumber; n++) {
				const top = editor.getTopForLineNumber(n) - scrollTop;
				if (top > layout.height) break;
				// Long lines are clipped by the viewport anyway
				lines.push({ top, text: (model?.getLineContent(n) ?? '').slice(0, 240) });
			}
		}
		return {
			contentLeft: layout.contentLeft,
			lineHeight: font.lineHeight,
			fontFamily: font.fontFamily,
			fontSize: font.fontSize,
			letterSpacing: font.letterSpacing,
			lines
		};
	}

	onMount(() => {
		// Simple worker setup for basic functionality
		self.MonacoEnvironment = {
			getWorker: function () {
				return new editorWorker();
			}
		};

		// We only ship the generic editor worker, so turn off the JS/TS language service
		// (IntelliSense, diagnostics, inlay hints...). It would otherwise request its own
		// TypeScript worker and fail with "Missing requestHandler". Syntax highlighting is
		// separate (Monarch tokenizer) and keeps working.
		const noLanguageService = {
			completionItems: false,
			hovers: false,
			documentSymbols: false,
			definitions: false,
			references: false,
			documentHighlights: false,
			rename: false,
			diagnostics: false,
			documentRangeFormattingEdits: false,
			signatureHelp: false,
			onTypeFormattingEdits: false,
			codeActions: false,
			inlayHints: false
		};
		monaco.typescript.javascriptDefaults.setModeConfiguration(noLanguageService);
		monaco.typescript.typescriptDefaults.setModeConfiguration(noLanguageService);

		defineThemes();
		editor = monaco.editor.create(editorElement, {
			value,
			language,
			theme: getTheme(),
			automaticLayout,
			readOnly,
			placeholder,
			fontFamily:
				'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
			fontSize: 13,
			lineHeight: 21,
			minimap: { enabled: false },
			scrollBeyondLastLine: false,
			lineNumbers: 'on',
			lineNumbersMinChars: 3,
			lineDecorationsWidth: 12,
			glyphMargin: false,
			folding: false,
			renderLineHighlight: readOnly ? 'none' : 'all',
			overviewRulerLanes: 0,
			overviewRulerBorder: false,
			hideCursorInOverviewRuler: true,
			scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
			cursorBlinking: 'smooth',
			cursorSmoothCaretAnimation: 'on',
			smoothScrolling: true,
			roundedSelection: true,
			padding: { top: 14, bottom: 14 }
		});

		onready?.({ snapshot });

		editor.onDidChangeModelContent(() => {
			const newValue = editor.getValue();
			if (newValue !== value) {
				value = newValue;
			}
		});

		// Watch for dark mode changes on <html> element
		observer = new MutationObserver(() => {
			monaco.editor.setTheme(getTheme());
		});
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class']
		});
	});

	onDestroy(() => {
		observer?.disconnect();
		monaco?.editor.getModels().forEach((model) => model.dispose());
		editor?.dispose();
	});

	$effect(() => {
		if (editor) {
			if (editor.getValue() !== value) {
				editor.setValue(value);
			}
			// Update language when it changes
			const model = editor.getModel();
			if (model && model.getLanguageId() !== language) {
				monaco.editor.setModelLanguage(model, language);
			}
		}
	});
</script>

<div bind:this={editorElement} class={cn('h-full w-full', className)}></div>
