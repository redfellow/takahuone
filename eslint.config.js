import js from "@eslint/js";
import tseslint from "typescript-eslint";
import stylistic from "@stylistic/eslint-plugin";
import globals from "globals";

const NO_SERVER = { regex: "/server(/|$)", message: "Browser code must not import server code." };
/** Forbids `pattern` everywhere in `folder`, and server code too in its browser part `web`. A later block replaces the rule of an earlier one, so the second repeats the first's pattern. */
function importRules(folder, web, pattern) {
	return [
		{ files: [`${folder}/**/*.{ts,tsx}`], rules: { "no-restricted-imports": ["error", { patterns: [pattern] }] } },
		{ files: [`${folder}/${web}/**/*.{ts,tsx}`], rules: { "no-restricted-imports": ["error", { patterns: [pattern, NO_SERVER] }] } }
	];
}

export default tseslint.config(
	{ ignores: ["**/.history/**", "**/dist/**", "node_modules/**", "data/**", "games/roachlike/**", "playwright-report/**", "test-results/**"] },
	js.configs.recommended,
	...tseslint.configs.recommended,
	{
		languageOptions: { globals: { ...globals.node, ...globals.browser } },
		plugins: { "@stylistic": stylistic },
		rules: {
			"@stylistic/brace-style": ["error", "stroustrup", { allowSingleLine: true }],
			"@stylistic/indent": ["error", "tab", { SwitchCase: 1 }],
			"@stylistic/quotes": ["error", "double", { avoidEscape: true }],
			"@stylistic/semi": ["error", "always"],
			"@typescript-eslint/no-explicit-any": "error",
			"@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
			"no-restricted-syntax": ["error", { selector: "ArrowFunctionExpression[body.type='BlockStatement']", message: "Use a named/function expression for multiline functions." }]
		}
	},
	{
		files: ["**/*.ts", "**/*.tsx"],
		rules: { "@typescript-eslint/explicit-module-boundary-types": "error" }
	},
	// Imports go one way: apps → games → kit. The kit knows no game, games do not know each other, and browser code stays clear of server code.
	...importRules("packages/*", "src/web", { regex: "^@takahuone/(?!kit(/|$))|/(games|apps)/", message: "The kit must not import a game or an app." }),
	...importRules("games/viela", "src/web", { regex: "^@takahuone/(?!(kit|viela)(/|$))|/(games|apps|packages)/", message: "A game may import only itself and the kit." }),
	...importRules("apps/web", "src", { regex: "/(games|packages)/", message: "Import a game or the kit by its package name." })
);
