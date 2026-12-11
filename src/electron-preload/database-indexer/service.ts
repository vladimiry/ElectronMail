import {addDocumentToIndex, createIndex, removeDocumentFromIndex, vacuumIndex} from "ndx";
import {expandTerm, query} from "ndx-query";
import type {QueryResult} from "ndx-query";
import {Subscription} from "rxjs";

import {buildLoggerBundle, resolveIpcMainApi} from "src/electron-preload/lib/util";
import {htmlToText} from "src/shared/util/html-to-text";
import {INDEXABLE_MAIL_FIELDS, IndexableMail, MailAddress, MIME_TYPES} from "src/shared/model/database";
import {readMailBody} from "src/shared/util/entity";

const logger = buildLoggerBundle(__filename);

export const SERVICES_FACTORY = {
    // tslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
    cleanup: () => {
        const subscription = new Subscription();
        const promise = new Promise<void>((resolve) => {
            window.onbeforeunload = () => {
                resolve();
                subscription.unsubscribe();
                logger.info(`"window.beforeunload" handler executed`);
            };
        });
        return {subscription, promise};
    },
    // tslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
    apiClient: (finishPromise: Promise<void>) => resolveIpcMainApi({finishPromise, logger}),
} as const;

const lowerCaseFilter = (term: string): string => {
    return term.toLowerCase();
};

type tokenizerType = (value: string) => string[];

const tokenizer: tokenizerType = ((): tokenizerType => {
    const tokenizeRe = /[\s-]+/; // whitespace and hyphen
    const result: tokenizerType = (value) => {
        return value.trim().split(tokenizeRe);
    };
    return result;
})();

type trimNonLetterCharactersFilterType = (value: string) => string;

const trimNonLetterCharactersFilter: trimNonLetterCharactersFilterType = ((): trimNonLetterCharactersFilterType => {
    // TODO make sure all the possible unicode categories listed here except {L} and {N}
    const toTrim = "[\\p{M}\\p{Z}\\p{S}\\p{P}\\p{C}]+";
    const startEndTrimmingRe = new RegExp(`(^${toTrim})|(${toTrim}$)`, "gu");

    return (value: string) => value.replace(startEndTrimmingRe, "");
})();

function buildFieldDescription(): DeepReadonly<
    Record<typeof INDEXABLE_MAIL_FIELDS[number], {accessor: (doc: IndexableMail) => string; boost: number}>
> {
    const joinListBy = " ";
    const buildMailAddressGetter: (address: MailAddress) => string = (address) => {
        return [...(address.name ? [address.name] : []), address.address].join(joinListBy);
    };

    return {
        subject: {accessor: ({subject}) => subject, boost: 7},
        body: {
            accessor: (mail) => {
                const {subject, mimeType} = mail;
                // decompressed here and not in the main process, so only the body of the mail being indexed is held decompressed
                const body = readMailBody(mail);

                if (mimeType === MIME_TYPES.PLAINTEXT) {
                    return body;
                }

                try {
                    return htmlToText(body);
                } catch (error) {
                    if (error instanceof RangeError) {
                        const msg = `falling back to iframe-based "html-to-text" conversion`;
                        logger.error(msg, "error: ", error);
                        logger.verbose(msg, "subject: ", subject);
                        return body;
                    }
                    throw error;
                }
            },
            boost: 5,
        },
        sender: {accessor: ({sender}) => buildMailAddressGetter(sender), boost: 1},
        toRecipients: {accessor: ({toRecipients}) => toRecipients.map(buildMailAddressGetter).join(joinListBy), boost: 1},
        ccRecipients: {accessor: ({ccRecipients}) => ccRecipients.map(buildMailAddressGetter).join(joinListBy), boost: 1},
        bccRecipients: {accessor: ({bccRecipients}) => bccRecipients.map(buildMailAddressGetter).join(joinListBy), boost: 1},
        attachments: {accessor: ({attachments}) => attachments.map(({name}) => name).join(joinListBy), boost: 1},
        mimeType: {accessor: ({mimeType}) => mimeType, boost: 0},
    };
}

type MailsIndexKey = Readonly<Pick<IndexableMail, "pk">>;

export function createMailsIndex(): {
    add: (mail: IndexableMail) => void;
    remove: (id: MailsIndexKey["pk"]) => void;
    search: (q: string) => {items: Array<QueryResult<MailsIndexKey["pk"]>>; expandedTerms: string[]};
} {
    const fieldDescription = buildFieldDescription();
    const index = createIndex<MailsIndexKey>(Object.keys(fieldDescription).length);
    const fields = Object.values(fieldDescription);
    const fieldAccessors = fields.map((field) => field.accessor);
    const fieldBoostFactors = fields.map((field) => field.boost);
    const termFilter = (term: string): string => {
        return trimNonLetterCharactersFilter( // "trimNonWordCharactersFilter" from "ndx-utils" is too aggressive
            lowerCaseFilter(term),
        );
    };
    // "removeDocumentFromIndex" leaves the postings in the index until "vacuumIndex" gets called, so each indexed version
    // of a mail gets its own key, this way "query" can skip the leftovers of older versions and "vacuumIndex" can drop them
    const keys = new Map<MailsIndexKey["pk"], MailsIndexKey>();
    const removedKeys = new Set<MailsIndexKey>();
    const remove = (pk: MailsIndexKey["pk"]): void => {
        const key = keys.get(pk);
        if (!key) {
            return;
        }
        keys.delete(pk);
        removeDocumentFromIndex(index, removedKeys, key);
        // vacuuming walks through the whole index, so it only happens once removed docs make up a good part of it
        if (removedKeys.size >= Math.max(100, index.docs.size / 4)) {
            vacuumIndex(index, removedKeys);
        }
    };

    return {
        add: (mail) => {
            // mails get indexed again on every update (read flag, labels, etc), so the previous version has to go first
            remove(mail.pk);
            const key = {pk: mail.pk};
            keys.set(mail.pk, key);
            addDocumentToIndex(index, fieldAccessors, tokenizer, termFilter, key, mail);
        },
        remove,
        search: (q) => {
            return {
                items: query(index, fieldBoostFactors, 1.2, 0.75, tokenizer, termFilter, removedKeys, q)
                    .map(({key, score}) => ({key: key.pk, score})),
                expandedTerms: expandTerm(index, q),
            };
        },
    };
}

type MailsIndex = ReturnType<typeof createMailsIndex>;

export function addToMailsIndex(index: MailsIndex, mails: IndexableMail[]): void {
    for (const mail of mails) {
        index.add(mail);
    }
}

export function removeMailsFromIndex(index: MailsIndex, pks: Array<Pick<IndexableMail, "pk">>): void {
    for (const {pk} of pks) {
        index.remove(pk);
    }
}
