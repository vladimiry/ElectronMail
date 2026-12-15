import fs from "fs";
import path from "path";
import {pathToFileURL} from "url";

import {BROWSER_WINDOW_RELATIVE_DESKTOP_NOTIFICATION_ICON, WEB_PROTOCOL_DIR} from "src/shared/const";

const APP_DIR = process.env.NODE_ENV === "development" ? "./app-dev" : "./app";

export function finalizeBrowserWindowBuild(): void {
    // test async downlevel complete
    const filePatterns = [
        // eslit-disable-next-line max-len
        `const {DbViewModule} = yield __webpack_require__.e("_db-view").then(() => __webpack_require__("./src/web/browser-window/app/_db-view/db-view.module.ts"));`,
        `customCssKey = yield webView.insertCSS(customCSS);`,
    ] as const;
    const fileLocation = path.join(APP_DIR, WEB_PROTOCOL_DIR, `./browser-window/_accounts.mjs`);
    const fileContent = fs.readFileSync(fileLocation, "utf8");

    if (filePatterns.some((pattern) => !fileContent.includes(pattern))) {
        throw new Error(`Failed to resolve all the scan patterns in the "${fileLocation}" file`);
    }

    // copy desktop notification icon
    const destFilePath = path.join(APP_DIR, WEB_PROTOCOL_DIR, BROWSER_WINDOW_RELATIVE_DESKTOP_NOTIFICATION_ICON);
    fs.mkdirSync(path.dirname(destFilePath), {recursive: true});
    fs.copyFileSync("./src/assets/dist/icons/icon.png", destFilePath);
    if (!fs.existsSync(destFilePath)) {
        throw new Error(`Failed to resolve "${destFilePath}" file`);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    finalizeBrowserWindowBuild();
}
