// @ts-check

import {configs as angularEslintConfigs, createProcessor as angularEslintCreateProcessor} from "angular-eslint";
import {defineConfig, globalIgnores} from "eslint/config";
import eslintJs from "@eslint/js";
import {importX} from "eslint-plugin-import-x";
import {configs as sonarjsConfigs} from "eslint-plugin-sonarjs";
import tseslint from "typescript-eslint";

export default defineConfig(
    globalIgnores([
        "**/node_modules/**",
        "**/app/**",
        "**/app-dev/**",
        "**/dist/**",
        "**/output/**",
    ]),
    {
        files: ["**/*.{js,mjs}"],
        extends: [
            eslintJs.configs.recommended,
            tseslint.configs.recommendedTypeChecked,
            importX.flatConfigs.recommended,
            sonarjsConfigs.recommended,
        ],
        languageOptions: {
            parser: tseslint.parser,
            parserOptions: {
                projectService: {
                    allowDefaultProject: ["*.js", "*.mjs"],
                },
                tsconfigRootDir: import.meta.dirname,
            },
        },
    },
    {
        files: ["**/*.ts"],
        extends: [
            tseslint.configs.recommendedTypeChecked,
            importX.flatConfigs.recommended,
            importX.flatConfigs.typescript,
            sonarjsConfigs.recommended,
        ],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            "max-len": ["error", {code: 140}],
            "no-console": "error",
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        "rxjs/*",
                        "!rxjs/operators",
                    ],
                    paths: [
                        {
                            name: "@ngrx/store",
                            importNames: ["props"],
                            message: "Import \"props\" from \"src/shared/ngrx-util\" instead.",
                        },
                        {
                            name: "@ngrx/effects",
                            importNames: ["ofType"],
                            message: "Import \"ofType\" from \"src/shared/ngrx-util-of-type\" instead.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/web/browser-window/**/*.ts"],
        extends: [angularEslintConfigs.tsRecommended],
        processor: angularEslintCreateProcessor(),
        rules: {
            "@angular-eslint/directive-selector": [
                "error",
                {type: "attribute", prefix: "electron-mail", style: "camelCase"},
            ],
            "@angular-eslint/component-selector": [
                "error",
                {type: "element", prefix: "electron-mail", style: "kebab-case"},
            ],
        },
    },
    {
        files: ["src/web/browser-window/**/*.component.html"],
        extends: [
            ...angularEslintConfigs.templateRecommended,
            ...angularEslintConfigs.templateAccessibility,
        ],
    },
);
