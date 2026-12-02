import { test, expect } from '@playwright/test';
import { testSetup } from './frontent-test-utils.js';

for (const switchChat of [false, true]) {
    test(`chat save ${switchChat ? 'does not overwrite a different chat' : 'holds the lock and drains queued changes'}`, async ({ page }) => {
        await page.route('**/api/settings/get', async route => {
            const response = await route.fetch();
            const data = await response.json();
            data.settings = JSON.stringify({ ...JSON.parse(data.settings), firstRun: false });
            await route.fulfill({ response, json: data });
        });
        await testSetup.awaitST({ page });

        const result = await page.evaluate(async (switchChat) => {
            const app = await import('/script.js');
            const { Popup } = await import('/scripts/popup.js');
            const previousCharacter = app.this_chid;
            const originalInput = Popup.show.input;
            const originalFetch = window.fetch;
            const originalSetTimeout = window.setTimeout;
            let warning;
            let writes = 0;
            let prompts = 0;
            let entered;
            let approve;
            const popupOpened = new Promise(resolve => { entered = resolve; });
            const popupResult = new Promise(resolve => { approve = resolve; });
            let pending;
            const originalLength = app.characters.length;
            try {
                app.characters.push({ name: 'Lock test', chat: 'disposable', avatar: 'lock-test.png' });
                app.setCharacterId(app.characters.length - 1);
                window.setTimeout = (callback, delay, ...args) => {
                    if (delay === 60000) {
                        warning = () => callback(...args);
                        return originalSetTimeout(callback, delay, ...args);
                    }
                    return originalSetTimeout(callback, delay, ...args);
                };
                window.fetch = async (input, init) => {
                    if (input !== '/api/chats/save') return originalFetch(input, init);
                    writes++;
                    return writes === 1
                        ? Response.json({ error: 'integrity' }, { status: 409 })
                        : Response.json({ result: 'ok' });
                };
                Popup.show.input = () => {
                    prompts++;
                    entered();
                    return popupResult;
                };

                pending = app.saveChatConditional();
                await popupOpened;
                warning();
                await Promise.all([app.saveChatConditional(), app.saveChatConditional()]);
                const beforeConfirmation = { locked: app.isChatSaving, writes, prompts };
                if (switchChat) {
                    app.characters.push({ name: 'Other chat', chat: 'separate', avatar: 'other-chat.png' });
                    app.setCharacterId(app.characters.length - 1);
                }
                approve('OVERWRITE');
                await pending;
                const afterConfirmation = { locked: app.isChatSaving, writes, prompts };
                await app.saveChatConditional();
                return { beforeConfirmation, afterConfirmation, subsequentWrites: writes };
            } finally {
                approve('OVERWRITE');
                await pending;
                Popup.show.input = originalInput;
                window.fetch = originalFetch;
                window.setTimeout = originalSetTimeout;
                app.characters.length = originalLength;
                app.setCharacterId(previousCharacter);
            }
        }, switchChat);

        expect(result).toEqual({
            beforeConfirmation: { locked: true, writes: 1, prompts: 1 },
            afterConfirmation: { locked: false, writes: switchChat ? 1 : 3, prompts: 1 },
            subsequentWrites: switchChat ? 2 : 4,
        });
    });
}
