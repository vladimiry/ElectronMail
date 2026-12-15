import {
    WEBVIEW_PRIMARY_INTERNALS_APP_TYPES, WEBVIEW_PRIMARY_INTERNALS_KEYS,
} from "src/electron-preload/webview/primary/common/provider-api/const";

export const PROVIDER_APP_NAMES = [
    WEBVIEW_PRIMARY_INTERNALS_APP_TYPES[0],
    "proton-account",
    WEBVIEW_PRIMARY_INTERNALS_APP_TYPES[1],
    WEBVIEW_PRIMARY_INTERNALS_APP_TYPES[2],
    "proton-vpn-settings",
] as const;

export const PROVIDER_REPO_STANDARD_SETUP_WEBPACK_INDEX_ENTRY_ITEMS = [
    // immediate
    "../../packages/components/containers/app/StandardPrivateApp.tsx",
    // lazy/dynamic
    // triggered via "../../packages/components/containers/app/StandardPrivateApp.tsx":
    "../../packages/app-context/useApi.ts",
    "../../packages/components/hooks/useAuthentication.ts",
    "../../packages/app-context/useCache.ts",
    "../../node_modules/react-router/esm/react-router.js",
] as const;

// The WebClients's tag/commits for v5.3.11 release have been selected by the following criteria:
//   - close by date to used in v5.3.10 release
//   - allowing to apply original v5.3.10 patches

// using "<app-type>-api"-like subdomain as discussed in https://github.com/ProtonMail/WebClients/issues/276
export const PROVIDER_REPO_MAP = {
    [PROVIDER_APP_NAMES[0]]: {
        basePath: "",
        apiSubdomain: "mail-api",
        repoRelativeDistDir: "./dist",
        tag: "374e831151db77263c14ebbed05c85e8b78a1936", // Sep 10
        protonPack: {
            webpackIndexEntryItems: [
                // immediate
                "../../packages/shared/lib/api/contacts.ts",
                "../../packages/shared/lib/api/events.ts",
                "../../packages/shared/lib/api/labels.ts",
                "../../packages/shared/lib/api/messages.ts",
                "../../packages/shared/lib/mail/mailSettings.ts",
                WEBVIEW_PRIMARY_INTERNALS_KEYS["proton-mail"].key,
                "./src/app/helpers/mailboxUrl.ts",
                "./src/app/helpers/message/messageDecrypt.ts",
                // lazy/dynamic
                // triggered via "./src/app/components/layout/PrivateLayout.tsx":
                "../../packages/components/hooks/useGetVerificationPreferences.ts",
                "../../packages/mail/store/mailSettings/hooks.ts",
                "./src/app/helpers/attachment/attachmentLoader.ts",
                "./src/app/hooks/message/useGetMessageKeys.ts",
                "./src/app/hooks/contact/useContacts.ts",
                ...PROVIDER_REPO_STANDARD_SETUP_WEBPACK_INDEX_ENTRY_ITEMS,
            ],
        },
    },
    [PROVIDER_APP_NAMES[1]]: {
        basePath: "account",
        apiSubdomain: "account-api",
        repoRelativeDistDir: "./dist",
        tag: "2d1faed36a92d534456868e546b89960ce387af8", // Sep 21
        protonPack: {},
    },
    [PROVIDER_APP_NAMES[2]]: {
        basePath: "calendar",
        apiSubdomain: "calendar-api",
        repoRelativeDistDir: "./dist",
        tag: "374e831151db77263c14ebbed05c85e8b78a1936", // Sep 10
        protonPack: {
            webpackIndexEntryItems: [
                // immediate
                WEBVIEW_PRIMARY_INTERNALS_KEYS["proton-calendar"].key,
                ...PROVIDER_REPO_STANDARD_SETUP_WEBPACK_INDEX_ENTRY_ITEMS,
            ],
        },
    },
    [PROVIDER_APP_NAMES[3]]: {
        basePath: "drive",
        apiSubdomain: "drive-api",
        repoRelativeDistDir: "./dist",
        tag: "400a7bb82c31caaf000d9eb348c40f1c57afc4b9", // Sep 14
        protonPack: {
            webpackIndexEntryItems: [
                // immediate
                WEBVIEW_PRIMARY_INTERNALS_KEYS["proton-drive"].key,
                ...PROVIDER_REPO_STANDARD_SETUP_WEBPACK_INDEX_ENTRY_ITEMS,
            ],
        },
    },
    [PROVIDER_APP_NAMES[4]]: {
        basePath: "account/vpn",
        apiSubdomain: "account-api",
        repoRelativeDistDir: "./dist",
        tag: "2d1faed36a92d534456868e546b89960ce387af8", // Sep 21
        protonPack: {},
    },
} as const;

export const PROTON_SHARED_MESSAGE_INTERFACE = {projectRelativeFile: "./lib/interfaces/mail/Message.ts", url: ""} as const;
