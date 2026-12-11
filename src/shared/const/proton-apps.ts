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

// using "<app-type>-api"-like subdomain as discussed in https://github.com/ProtonMail/WebClients/issues/276
export const PROVIDER_REPO_MAP = {
    [PROVIDER_APP_NAMES[0]]: {
        basePath: "",
        apiSubdomain: "mail-api",
        repoRelativeDistDir: "./dist",
        tag: "proton-mail@5.0.145.11", // a8c842473d435e72b1a141b064c32d246aa822ad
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
                "../../packages/mail-message/src/helpers/message/messageDecrypt.ts",
                // lazy/dynamic
                // triggered via "./src/app/components/layout/PrivateLayout.tsx":
                "../../packages/components/hooks/useGetVerificationPreferences.ts",
                "../../packages/mail/store/mailSettings/hooks.ts",
                "../../packages/mail-message/src/helpers/attachment/attachmentLoader.ts",
                "./src/app/hooks/message/useGetMessageKeys.ts",
                "../../packages/mail-message/src/hooks/contact/useContacts.ts",
                ...PROVIDER_REPO_STANDARD_SETUP_WEBPACK_INDEX_ENTRY_ITEMS,
            ],
        },
    },
    [PROVIDER_APP_NAMES[1]]: {
        basePath: "account",
        apiSubdomain: "account-api",
        repoRelativeDistDir: "./dist",
        tag: "proton-account@5.0.453.0", // 4b407a98bdb09dce7c984ffb55bf684d996ea688
        protonPack: {},
    },
    [PROVIDER_APP_NAMES[2]]: {
        basePath: "calendar",
        apiSubdomain: "calendar-api",
        repoRelativeDistDir: "./dist",
        tag: "proton-calendar@5.0.145.6", // 57cf0530d9c94691626221b3914346b63d98c9a1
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
        tag: "proton-drive@5.2.0+adcb988d", // adcb988d06d25c412e87066341339837cc94a5af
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
        tag: "proton-vpn-settings@5.0.430.0", // b8274841352fbee2ba86abd9a348865005bdff16
        protonPack: {},
    },
} as const;

export const PROTON_SHARED_MESSAGE_INTERFACE = {projectRelativeFile: "./lib/interfaces/mail/Message.ts", url: ""} as const;
