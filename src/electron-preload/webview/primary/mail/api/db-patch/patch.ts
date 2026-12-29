import {chunk} from "remeda";

import {curryFunctionMembers} from "src/shared/util";
import * as Database from "src/electron-preload/webview/lib/database-entity";
import {DbPatch} from "src/shared/api/common";
import {isIgnorable404Error} from "src/electron-preload/webview/primary/util";
import {LABEL_TYPE, SYSTEM_FOLDER_IDENTIFIERS} from "src/shared/model/database";
import {Logger} from "src/shared/model/common";
import {ProviderApi} from "src/electron-preload/webview/primary/mail/provider-api/model";
import {resolveIpcMainApi, sanitizeProtonApiError} from "src/electron-preload/lib/util";
import * as RestModel from "src/electron-preload/webview/lib/rest-model";

export const buildDbPatch = async (
    providerApi: ProviderApi,
    // without "login" the stored mails don't get resolved, so all the updated ones get fetched
    input: {events: Array<Pick<RestModel.Event, "Messages" | "Labels" | "Contacts">>; parentLogger: Logger; login?: string},
    nullUpsert = false,
): Promise<DbPatch> => {
    const logger = curryFunctionMembers(input.parentLogger, nameof(buildDbPatch));
    const mapping:
        & Record<"mails" | "folders" | "contacts", {
            remove: Array<{pk: string}>;
            // TODO put entire entity update to "upsertIds" array ("gotTrashed" needed only for "message" updates)
            upsertIds: Array<{id: RestModel.Id; gotTrashed?: boolean}>;
        }>
        & {
            mails: {
                updatesArrayPropName: keyof Pick<RestModel.Event, "Messages">;
                updatesMappedByEntityId: Map<RestModel.Id, Array<Unpacked<Required<RestModel.Event>["Messages"]>>>;
            };
            folders: {
                updatesArrayPropName: keyof Pick<RestModel.Event, "Labels">;
                updatesMappedByEntityId: Map<RestModel.Id, Array<Unpacked<Required<RestModel.Event>["Labels"]>>>;
            };
            contacts: {
                updatesArrayPropName: keyof Pick<RestModel.Event, "Contacts">;
                updatesMappedByEntityId: Map<RestModel.Id, Array<Unpacked<Required<RestModel.Event>["Contacts"]>>>;
            };
        } = {
            mails: {
                updatesArrayPropName: "Messages",
                updatesMappedByEntityId: new Map(),
                remove: [],
                upsertIds: [],
            },
            folders: {
                updatesArrayPropName: "Labels",
                updatesMappedByEntityId: new Map(),
                remove: [],
                upsertIds: [],
            },
            contacts: {
                updatesArrayPropName: "Contacts",
                updatesMappedByEntityId: new Map(),
                remove: [],
                upsertIds: [],
            },
        };
    const entityTypes = Object.keys(mapping) as Array<keyof typeof mapping>;

    for (const event of input.events) {
        for (const entityType of entityTypes) {
            const {updatesArrayPropName, updatesMappedByEntityId} = mapping[entityType];

            for (const update of (event[updatesArrayPropName] ?? [])) {
                updatesMappedByEntityId.set(update.ID, [...(updatesMappedByEntityId.get(update.ID) ?? []), update]);
            }
        }
    }

    logger.verbose(
        [
            `resolved unique entities to process history chain:`,
            entityTypes.map((key) => `${key}: ${mapping[key].updatesMappedByEntityId.size}`).join("; "),
        ].join(" "),
    );

    for (const entityType of entityTypes) {
        const {updatesMappedByEntityId, upsertIds, remove} = mapping[entityType];

        for (const updates of updatesMappedByEntityId.values()) {
            // we take here just last update item as the most actual one
            const [update] = updates.slice().reverse(); // immutable reversing (assuming that entity updates sorted in ASC order)

            if (!update) {
                throw new Error("Failed to resolve the entity update item");
            }

            if (update.Action === RestModel.EVENT_ACTION.DELETE) {
                // "delete" action being placed at the tail is irrecoverable
                // so if it presents in the updates list then we don't process the list any longer
                remove.push({pk: Database.buildPk(update.ID)});
            } else {
                upsertIds.push({
                    id: update.ID,
                    gotTrashed: Boolean(update.Message?.LabelIDsAdded?.includes(SYSTEM_FOLDER_IDENTIFIERS.Trash)),
                });
            }
        }
    }

    const patch: DbPatch = {
        conversationEntries: {remove: [], upsert: []},
        mails: {remove: mapping.mails.remove, upsert: []},
        folders: {remove: mapping.folders.remove, upsert: []},
        contacts: {remove: mapping.contacts.remove, upsert: []},
    };

    if (!nullUpsert) {
        // TODO process 404/422 error of fetching individual entity ("message" case is handled, see "error.data.Code === 15052" check below)
        //      so we could catch the individual entity fetching error
        //      404/422 error can be ignored as if it occurs because user was moving the email from here to there ending up
        //      removing it while syncing cycle was in progress

        const mergedMailPks = new Set<string>();

        // updating the stored mails with the events data, no need to fetch the complete message if just flags/labels got changed
        if (input.login) {
            const {login} = input;
            const eventMessagesMappedByPk = new Map(
                mapping.mails.upsertIds.flatMap(({id}) => {
                    const updates = mapping.mails.updatesMappedByEntityId.get(id) ?? [];
                    const eventMessages = updates.flatMap(({Action, Message}) =>
                        Action === RestModel.EVENT_ACTION.UPDATE_FLAGS && Message ? [Message] : []
                    );
                    return eventMessages.length === updates.length ? [[Database.buildPk(id), eventMessages] as const] : [];
                }),
            );

            // small portions as the merging is synchronous, so a large one would freeze the page
            for (const pks of chunk([...eventMessagesMappedByPk.keys()], 20)) {
                for (const mail of await resolveIpcMainApi({logger})("dbGetAccountStoredMails")({login, pks})) {
                    const mergedMail = Database.mergeMailFlagsUpdates(mail, eventMessagesMappedByPk.get(mail.pk) ?? [], logger);
                    if (mergedMail) {
                        patch.mails.upsert.push(mergedMail);
                        mergedMailPks.add(mergedMail.pk);
                    }
                }
            }

            logger.verbose(`flags/labels only updates: ${eventMessagesMappedByPk.size}, applied without fetching: ${mergedMailPks.size}`);
        }

        // fetching mails
        for (const {id /*, gotTrashed */} of mapping.mails.upsertIds) {
            if (mergedMailPks.has(Database.buildPk(id))) {
                continue;
            }
            try {
                const response = await providerApi.message.getMessage(id);
                patch.mails.upsert.push(await Database.buildMail(response.Message, providerApi));
            } catch (error) {
                if (/* gotTrashed && */ isIgnorable404Error(error)) {
                    // TODO suppress displaying the error on "proton ui" if message fetching got explicitly triggered vs background sync
                    logger.warn(
                        `skip message fetching as it has been already removed from the trash before fetch action started`,
                        JSON.stringify(sanitizeProtonApiError(error)),
                    );
                } else {
                    throw error;
                }
            }
        }

        // fetching folders/labels
        if (mapping.folders.upsertIds.length) {
            const upsertIds = mapping.folders.upsertIds.map(({id}) => id);
            await (async () => {
                // TODO explore possibility to fetch folders by IDs ("upsertIds" variable)
                //      currently we fetch all of them and reduce the needed
                const [labelsResponse, foldersResponse] = await Promise.all([
                    providerApi.label.get(LABEL_TYPE.MESSAGE_LABEL),
                    providerApi.label.get(LABEL_TYPE.MESSAGE_FOLDER),
                ]);
                const allFoldersFromServer = [...labelsResponse.Labels, ...foldersResponse.Labels];
                const foldersToPush = allFoldersFromServer.filter(({ID}) => upsertIds.includes(ID)).map(Database.buildFolder);
                patch.folders.upsert.push(...foldersToPush);
            })();
        }

        // fetching contacts
        for (const {id} of mapping.contacts.upsertIds) {
            const contactResponse = await providerApi.contact.getContact(id);
            patch.contacts.upsert.push(Database.buildContact(contactResponse.Contact));
        }
    } else {
        // we only need the data structure to be formed at this point, so no need to perform the actual fetching
        for (const key of entityTypes) {
            mapping[key].upsertIds.forEach(() => {
                (patch[key].upsert as any[]) // eslint-disable-line @typescript-eslint/no-explicit-any
                    .push(null);
            });
        }
    }

    logger.verbose(
        [`upsert/remove:`, entityTypes.map((key) => `${key}: ${patch[key].upsert.length}/${patch[key].remove.length}`).join("; ")].join(
            " ",
        ),
    );

    return patch;
};
